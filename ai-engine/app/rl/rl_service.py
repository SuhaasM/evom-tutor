from __future__ import annotations

import os
from dataclasses import dataclass
from typing import Dict
from typing import Optional

import torch

from app.rl.environment import A2COptimizer
from app.rl.environment import TelemetryState
from app.rl.environment import complexity_label_to_numeric
from app.rl.environment import compute_deterministic_reward
from app.rl.environment import train_single_step_a2c
from app.rl.model import ACTION_GUIDANCE
from app.rl.model import ACTION_LABELS
from app.rl.model import CodeOptimizationActorCritic


MODEL_WEIGHTS_FILENAME = "code_optimization_actor_critic.pt"
OPTIMIZER_STATE_FILENAME = "code_optimization_optimizer.pt"
WEIGHTS_SUBDIRECTORY = "checkpoints"


@dataclass
class RlInferenceResult:
    reward_score: float
    state_value: float
    action_index: int
    action_label: str
    guidance_text: str
    action_probabilities: Dict[str, float]
    time_complexity_numeric: float
    space_complexity_numeric: float
    telemetry_state: TelemetryState
    learning_step_stats: Optional[Dict[str, float]] = None
    model_weights_path: Optional[str] = None


class RlInferenceService:
    def __init__(
        self,
        weights_directory: Optional[str] = None,
        enable_training_updates: bool = True,
        device_preference: Optional[str] = None,
    ) -> None:
        if device_preference is None or device_preference == "auto":
            if torch.cuda.is_available():
                used_device = "cuda"
            elif hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
                used_device = "mps"
            else:
                used_device = "cpu"
        else:
            used_device = device_preference
        self.device = torch.device(used_device)

        self.model = CodeOptimizationActorCritic().to(self.device)
        self.model.eval()

        self.optimizer_handler = A2COptimizer(self.model)
        self.enable_training_updates = bool(enable_training_updates)
        self.inference_count = 0
        self.update_count = 0

        self.weights_directory = self._resolve_weights_directory(weights_directory)
        self._load_or_initialize_weights()

    def _resolve_weights_directory(self, custom_directory: Optional[str]) -> str:
        if custom_directory is not None:
            return custom_directory
        env_path = os.environ.get("TUTOR_RL_WEIGHTS_DIR")
        if env_path is not None and len(env_path) > 0:
            return env_path
        current_file = os.path.abspath(__file__)
        rl_package_dir = os.path.dirname(current_file)
        app_dir = os.path.dirname(rl_package_dir)
        project_dir = os.path.dirname(app_dir)
        fallback = os.path.join(project_dir, WEIGHTS_SUBDIRECTORY)
        return fallback

    def _ensure_weights_directory(self) -> None:
        if not os.path.isdir(self.weights_directory):
            os.makedirs(self.weights_directory, exist_ok=True)

    def _load_or_initialize_weights(self) -> None:
        self._ensure_weights_directory()
        model_path = os.path.join(self.weights_directory, MODEL_WEIGHTS_FILENAME)
        optimizer_path = os.path.join(self.weights_directory, OPTIMIZER_STATE_FILENAME)
        loaded_from_checkpoint = False
        if os.path.isfile(model_path):
            loaded_checkpoint = torch.load(
                model_path,
                map_location=self.device,
                weights_only=False,
            )
            if isinstance(loaded_checkpoint, dict) and "state_dict" in loaded_checkpoint:
                self.model.load_state_dict(loaded_checkpoint["state_dict"])
            else:
                self.model.load_state_dict(loaded_checkpoint)
            loaded_from_checkpoint = True
        if os.path.isfile(optimizer_path) and loaded_from_checkpoint:
            opt_checkpoint = torch.load(
                optimizer_path,
                map_location=self.device,
                weights_only=False,
            )
            if isinstance(opt_checkpoint, dict) and "optimizer_state" in opt_checkpoint:
                self.optimizer_handler.optimizer.load_state_dict(opt_checkpoint["optimizer_state"])
        self.model.eval()

    def save_weights(self, include_optimizer: bool = True) -> Dict[str, str]:
        self._ensure_weights_directory()
        model_path = os.path.join(self.weights_directory, MODEL_WEIGHTS_FILENAME)
        optimizer_path = os.path.join(self.weights_directory, OPTIMIZER_STATE_FILENAME)
        cpu_state = {}
        for key, value in self.model.state_dict().items():
            cpu_state[key] = value.detach().cpu()
        package = {
            "state_dict": cpu_state,
            "inference_count": self.inference_count,
            "update_count": self.update_count,
        }
        torch.save(package, model_path)
        if include_optimizer:
            optimizer_package = {
                "optimizer_state": self.optimizer_handler.optimizer.state_dict(),
                "learning_rate": self.optimizer_handler.learning_rate(),
            }
            torch.save(optimizer_package, optimizer_path)
            return {"model": model_path, "optimizer": optimizer_path}
        return {"model": model_path}

    def build_telemetry_state(
        self,
        cpu_time_micros: int,
        memory_bytes_used: int,
        optimization_score: Optional[float],
        time_complexity_label: Optional[str],
        space_complexity_label: Optional[str],
        code_text: Optional[str],
        loop_count: Optional[int],
        max_nesting_depth: Optional[int],
    ) -> TelemetryState:
        score_value = 0.0
        if optimization_score is not None:
            score_value = float(optimization_score)

        time_numeric = 2.0
        if time_complexity_label is not None and len(str(time_complexity_label)) > 0:
            time_numeric = complexity_label_to_numeric(str(time_complexity_label))
        space_numeric = 1.5
        if space_complexity_label is not None and len(str(space_complexity_label)) > 0:
            space_numeric = complexity_label_to_numeric(str(space_complexity_label))

        line_count = 0
        total_tokens = 0
        detected_loops = 0
        detected_nesting = 0
        current_indent_level = 0
        if code_text is not None:
            raw_lines = code_text.splitlines()
            line_count = len(raw_lines)
            total_tokens = max(1, len(code_text) // 5)
            for raw_line in raw_lines:
                stripped = raw_line.strip()
                if len(stripped) == 0:
                    continue
                leading_spaces = len(raw_line) - len(raw_line.lstrip(" "))
                tabs_in_leading = 0
                for character in raw_line:
                    if character == "\t":
                        tabs_in_leading = tabs_in_leading + 1
                    else:
                        break
                indent_width = leading_spaces + tabs_in_leading * 4
                if indent_width > 0:
                    current_indent_level = indent_width // 4
                else:
                    current_indent_level = 0
                if current_indent_level > detected_nesting:
                    detected_nesting = current_indent_level
                if stripped.startswith("for ") or stripped.startswith("while "):
                    detected_loops = detected_loops + 1
                if stripped.startswith("for(") or stripped.startswith("while("):
                    detected_loops = detected_loops + 1

        final_loop_count = int(loop_count) if loop_count is not None else 0
        if final_loop_count == 0:
            final_loop_count = detected_loops
        final_nesting = int(max_nesting_depth) if max_nesting_depth is not None else 0
        if final_nesting == 0:
            final_nesting = detected_nesting
        final_line_count = int(line_count) if int(line_count) > 0 else total_tokens
        cpu_micros = max(0, int(cpu_time_micros))
        mem_bytes = max(0, int(memory_bytes_used))

        state = TelemetryState(
            cpu_time_micros=float(cpu_micros),
            memory_bytes_used=float(mem_bytes),
            complexity_score=float(score_value),
            time_complexity_numeric=float(time_numeric),
            space_complexity_numeric=float(space_numeric),
            line_count=float(final_line_count),
            loop_count=float(final_loop_count),
            max_nesting_depth=float(final_nesting),
        )
        return state

    def _select_guidance_override(
        self,
        state: TelemetryState,
        predicted_index: int,
        predicted_label: str,
    ) -> str:
        baseline = ACTION_GUIDANCE.get(predicted_label, ACTION_GUIDANCE["ALGORITHMIC_SHIFT"])
        extra_lines = []
        if state.max_nesting_depth >= 3.0:
            extra_lines.append(
                "Nesting depth is "
                + str(int(state.max_nesting_depth))
                + ". Convert nested iteration into a sorting step followed by two-pointer sweep."
            )
        if state.loop_count >= 5.0:
            extra_lines.append(
                str(int(state.loop_count))
                + " loops detected. Collapse multi-pass scans into one composite iteration."
            )
        if state.memory_bytes_used >= 128.0 * 1024.0 * 1024.0:
            extra_lines.append(
                "Memory exceeds 128 MB. Replace materialized containers with streaming generators."
            )
        if state.cpu_time_micros >= 100_000.0:
            extra_lines.append(
                "CPU cost is high. Profile hotspots and eliminate unnecessary recomputation."
            )
        if state.time_complexity_numeric >= 3.0 or state.space_complexity_numeric >= 3.0:
            extra_lines.append(
                "Complexity class is O(N^k) with k >= 2. Consider divide-and-conquer or a hashmap-based transformation to drop k toward 1."
            )
        if len(extra_lines) == 0:
            return baseline
        return baseline + "\n" + "\n".join(extra_lines)

    def run_inference_and_learn(
        self,
        state: TelemetryState,
        all_test_cases_passed: Optional[bool],
        deterministic: bool = True,
    ) -> RlInferenceResult:
        self.inference_count = self.inference_count + 1

        passed_bool = bool(all_test_cases_passed) if all_test_cases_passed is not None else True
        reward = compute_deterministic_reward(state, passed_bool)

        state_tensor = state.to_tensor(dtype=torch.float32).unsqueeze(0).to(self.device)

        with torch.no_grad():
            self.model.eval()
            action_index_tensor, action_log_prob_tensor, value_tensor, probs_tensor, logits_tensor = self.model.act(
                state_tensor,
                deterministic=deterministic,
            )

        action_index = int(action_index_tensor.detach().cpu().item())
        state_value = float(value_tensor.detach().cpu().item())
        old_log_prob = float(action_log_prob_tensor.detach().cpu().item())
        probs_numpy = probs_tensor.detach().cpu().squeeze(0).numpy()
        action_probabilities = {}
        for i, label in enumerate(ACTION_LABELS):
            if i < len(probs_numpy):
                action_probabilities[label] = float(probs_numpy[i])
            else:
                action_probabilities[label] = 0.0

        max_prob_index = int(torch.argmax(probs_tensor.squeeze(0)).item())
        top_index = action_index
        if max_prob_index >= 0 and max_prob_index < len(ACTION_LABELS):
            top_index = max_prob_index
        chosen_label = ACTION_LABELS[top_index]
        guidance_text = self._select_guidance_override(state, top_index, chosen_label)

        learning_stats = None
        if self.enable_training_updates:
            self.model.train()
            bootstrap_value = 0.0
            learning_stats = train_single_step_a2c(
                self.model,
                self.optimizer_handler,
                state,
                action_index,
                old_log_prob,
                reward,
                bootstrap_value,
                done=True,
            )
            self.update_count = self.update_count + 1
            self.model.eval()

        result = RlInferenceResult(
            reward_score=reward,
            state_value=state_value,
            action_index=top_index,
            action_label=chosen_label,
            guidance_text=guidance_text,
            action_probabilities=action_probabilities,
            time_complexity_numeric=state.time_complexity_numeric,
            space_complexity_numeric=state.space_complexity_numeric,
            telemetry_state=state,
            learning_step_stats=learning_stats,
            model_weights_path=self.weights_directory,
        )
        return result
