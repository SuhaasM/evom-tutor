package com.example.demo.service;

import com.example.demo.dto.AiEngineExecutionRequest;
import com.example.demo.dto.CodeSubmissionRequest;
import com.example.demo.dto.TaskDetailResponse;
import com.example.demo.dto.TaskSubmissionResponse;
import com.example.demo.entity.ExecutionTask;
import com.example.demo.entity.ExecutionTask.TaskStatus;
import com.example.demo.entity.Student;
import com.example.demo.repository.ExecutionTaskRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatusCode;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.reactive.function.client.WebClient;
import reactor.core.publisher.Mono;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

@Slf4j
@Service
@RequiredArgsConstructor
public class TaskService {

    private final ExecutionTaskRepository taskRepository;
    private final StudentService studentService;
    private final WebClient aiEngineWebClient;

    @Async
    @Transactional
    public CompletableFuture<TaskSubmissionResponse> submitCodeAsync(CodeSubmissionRequest request) {
        log.info("Received code submission asynchronously for student: {}, challenge: {}",
                request.getStudentId(), request.getChallengeId());

        if (!studentService.existsById(request.getStudentId())) {
            throw new EntityNotFoundException("Student not found with id: " + request.getStudentId());
        }

        Student studentRef = new Student();
        studentRef.setId(request.getStudentId());

        ExecutionTask task = ExecutionTask.builder()
                .student(studentRef)
                .challengeId(request.getChallengeId())
                .challengeTitle(request.getChallengeTitle())
                .language(request.getLanguage())
                .submittedCode(request.getCode())
                .status(TaskStatus.QUEUED)
                .submittedAt(LocalDateTime.now())
                .build();

        ExecutionTask savedTask = taskRepository.save(task);
        log.info("Task created and queued with id: {}", savedTask.getId());

        TaskSubmissionResponse response = TaskSubmissionResponse.builder()
                .taskId(savedTask.getId())
                .studentId(request.getStudentId())
                .challengeId(savedTask.getChallengeId())
                .challengeTitle(savedTask.getChallengeTitle())
                .language(savedTask.getLanguage())
                .status(savedTask.getStatus())
                .submittedAt(savedTask.getSubmittedAt())
                .message("Code submitted successfully and queued for execution")
                .build();

        dispatchToExecutionEngine(savedTask.getId());

        return CompletableFuture.completedFuture(response);
    }

    @Async
    @Transactional(readOnly = true)
    public CompletableFuture<TaskDetailResponse> getTaskByIdAsync(UUID taskId) {
        log.debug("Fetching task details asynchronously for task: {}", taskId);
        ExecutionTask task = taskRepository.findByIdWithStudent(taskId)
                .orElseThrow(() -> new EntityNotFoundException("Task not found with id: " + taskId));

        return CompletableFuture.completedFuture(mapToDetailResponse(task));
    }

    @Async
    @Transactional(readOnly = true)
    public CompletableFuture<TaskDetailResponse> getTaskByIdAndStudentIdAsync(UUID taskId, UUID studentId) {
        log.debug("Fetching task details asynchronously for task: {} and student: {}", taskId, studentId);
        ExecutionTask task = taskRepository.findByIdAndStudentId(taskId, studentId)
                .orElseThrow(() -> new EntityNotFoundException("Task not found with id: " + taskId));

        return CompletableFuture.completedFuture(mapToDetailResponse(task));
    }

    @Async
    @Transactional(readOnly = true)
    public CompletableFuture<Page<TaskDetailResponse>> getTasksByStudentIdAsync(UUID studentId, Pageable pageable) {
        log.debug("Fetching tasks asynchronously for student: {}", studentId);
        if (!studentService.existsById(studentId)) {
            throw new EntityNotFoundException("Student not found with id: " + studentId);
        }
        Page<ExecutionTask> tasks = taskRepository.findByStudentId(studentId, pageable);
        return CompletableFuture.completedFuture(tasks.map(this::mapToDetailResponse));
    }

    @Async
    @Transactional(readOnly = true)
    public CompletableFuture<Page<TaskDetailResponse>> getTasksByStudentIdAndStatusAsync(
            UUID studentId, TaskStatus status, Pageable pageable) {
        log.debug("Fetching tasks asynchronously for student: {} with status: {}", studentId, status);
        if (!studentService.existsById(studentId)) {
            throw new EntityNotFoundException("Student not found with id: " + studentId);
        }
        Page<ExecutionTask> tasks = taskRepository.findByStudentIdAndStatus(studentId, status, pageable);
        return CompletableFuture.completedFuture(tasks.map(this::mapToDetailResponse));
    }

    @Async
    @Transactional
    public CompletableFuture<ExecutionTask> updateTaskStatusAsync(UUID taskId, TaskStatus newStatus) {
        log.debug("Updating task status asynchronously for task: {} to: {}", taskId, newStatus);
        ExecutionTask task = taskRepository.findById(taskId)
                .orElseThrow(() -> new EntityNotFoundException("Task not found with id: " + taskId));

        TaskStatus oldStatus = task.getStatus();
        task.setStatus(newStatus);

        if (newStatus == TaskStatus.EXECUTING) {
            task.setExecutionStartedAt(LocalDateTime.now());
        } else if (newStatus == TaskStatus.COMPLETED || newStatus == TaskStatus.FAILED || newStatus == TaskStatus.TIMEOUT) {
            task.setExecutionCompletedAt(LocalDateTime.now());
        }

        ExecutionTask saved = taskRepository.save(task);
        log.info("Task {} status updated from {} to {}", taskId, oldStatus, newStatus);
        return CompletableFuture.completedFuture(saved);
    }

    @Async
    @Transactional
    public CompletableFuture<ExecutionTask> saveExecutionResultsAsync(UUID taskId, ExecutionTask results) {
        log.info("Saving execution results asynchronously for task: {}", taskId);
        ExecutionTask task = taskRepository.findById(taskId)
                .orElseThrow(() -> new EntityNotFoundException("Task not found with id: " + taskId));

        task.setStatus(results.getStatus() != null ? results.getStatus() : TaskStatus.COMPLETED);
        task.setExecutionOutput(results.getExecutionOutput());
        task.setErrorMessage(results.getErrorMessage());
        task.setCpuTimeMicros(results.getCpuTimeMicros());
        task.setMemoryBytesUsed(results.getMemoryBytesUsed());
        task.setTimeComplexity(results.getTimeComplexity());
        task.setSpaceComplexity(results.getSpaceComplexity());
        task.setOptimizationScore(results.getOptimizationScore());
        task.setEfficiencyRating(results.getEfficiencyRating());
        task.setAllTestCasesPassed(results.getAllTestCasesPassed());
        task.setTotalTestCases(results.getTotalTestCases());
        task.setPassedTestCases(results.getPassedTestCases());
        task.setExpectedOutput(results.getExpectedOutput());
        task.setActualOutput(results.getActualOutput());
        task.setFeedbackSummary(results.getFeedbackSummary());
        task.setAiGuidance(results.getAiGuidance());
        task.setExecutionCompletedAt(LocalDateTime.now());

        if (results.getPointsAwarded() != null && results.getPointsAwarded() > 0) {
            task.setPointsAwarded(results.getPointsAwarded());
            studentService.addPointsAsync(task.getStudent().getId(), results.getPointsAwarded());
        }

        if (Boolean.TRUE.equals(results.getAllTestCasesPassed())) {
            studentService.incrementTasksCompletedAsync(task.getStudent().getId());
        }

        ExecutionTask saved = taskRepository.save(task);
        log.info("Execution results saved for task: {}. Status: {}", taskId, saved.getStatus());
        return CompletableFuture.completedFuture(saved);
    }

    @Async
    public CompletableFuture<Void> dispatchToExecutionEngine(UUID taskId) {
        log.info("Dispatching task {} to AI execution engine asynchronously", taskId);

        ExecutionTask task = taskRepository.findById(taskId)
                .orElseThrow(() -> new EntityNotFoundException("Task not found with id: " + taskId));

        AiEngineExecutionRequest payload = AiEngineExecutionRequest.builder()
                .taskId(task.getId())
                .studentId(task.getStudent() != null ? task.getStudent().getId() : null)
                .challengeId(task.getChallengeId())
                .challengeTitle(task.getChallengeTitle())
                .language(task.getLanguage())
                .submittedCode(task.getSubmittedCode())
                .submittedAt(task.getSubmittedAt())
                .build();

        updateTaskStatusAsync(taskId, TaskStatus.EXECUTING).join();

        return aiEngineWebClient.post()
                .uri("/api/execute")
                .bodyValue(payload)
                .retrieve()
                .onStatus(HttpStatusCode::is4xxClientError, clientResponse -> {
                    log.error("AI Engine returned client error for task {}: status {}",
                            taskId, clientResponse.statusCode());
                    updateTaskStatusAsync(taskId, TaskStatus.FAILED);
                    return Mono.empty();
                })
                .onStatus(HttpStatusCode::is5xxServerError, clientResponse -> {
                    log.error("AI Engine returned server error for task {}: status {}",
                            taskId, clientResponse.statusCode());
                    updateTaskStatusAsync(taskId, TaskStatus.FAILED);
                    return Mono.empty();
                })
                .toBodilessEntity()
                .doOnSuccess(response -> log.info(
                        "Task {} successfully dispatched to AI Engine - received HTTP {}",
                        taskId, response.getStatusCode()))
                .doOnError(error -> {
                    log.error("Failed to dispatch task {} to AI Engine: {}", taskId, error.getMessage(), error);
                    updateTaskStatusAsync(taskId, TaskStatus.FAILED);
                })
                .toFuture()
                .thenApply(response -> null);
    }

    @Transactional(readOnly = true)
    public Optional<Double> getAverageOptimizationScore(UUID studentId) {
        return taskRepository.calculateAverageOptimizationScoreByStudentId(studentId);
    }

    @Transactional(readOnly = true)
    public Optional<Double> getAverageEfficiencyRating(UUID studentId) {
        return taskRepository.calculateAverageEfficiencyRatingByStudentId(studentId);
    }

    @Transactional(readOnly = true)
    public long countCompletedTasksByStudent(UUID studentId) {
        return taskRepository.countByStudentIdAndStatus(studentId, TaskStatus.COMPLETED);
    }

    private TaskDetailResponse mapToDetailResponse(ExecutionTask task) {
        return TaskDetailResponse.builder()
                .taskId(task.getId())
                .studentId(task.getStudent() != null ? task.getStudent().getId() : null)
                .studentUsername(task.getStudent() != null ? task.getStudent().getUsername() : null)
                .challengeId(task.getChallengeId())
                .challengeTitle(task.getChallengeTitle())
                .language(task.getLanguage())
                .submittedCode(task.getSubmittedCode())
                .status(task.getStatus())
                .executionOutput(task.getExecutionOutput())
                .errorMessage(task.getErrorMessage())
                .cpuTimeMicros(task.getCpuTimeMicros())
                .memoryBytesUsed(task.getMemoryBytesUsed())
                .timeComplexity(task.getTimeComplexity())
                .spaceComplexity(task.getSpaceComplexity())
                .optimizationScore(task.getOptimizationScore())
                .efficiencyRating(task.getEfficiencyRating())
                .pointsAwarded(task.getPointsAwarded())
                .expectedOutput(task.getExpectedOutput())
                .actualOutput(task.getActualOutput())
                .allTestCasesPassed(task.getAllTestCasesPassed())
                .totalTestCases(task.getTotalTestCases())
                .passedTestCases(task.getPassedTestCases())
                .feedbackSummary(task.getFeedbackSummary())
                .aiGuidance(task.getAiGuidance())
                .submittedAt(task.getSubmittedAt())
                .executionStartedAt(task.getExecutionStartedAt())
                .executionCompletedAt(task.getExecutionCompletedAt())
                .build();
    }
}
