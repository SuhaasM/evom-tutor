package com.example.demo.controller;

import com.example.demo.dto.CodeSubmissionRequest;
import com.example.demo.dto.TaskDetailResponse;
import com.example.demo.dto.TaskSubmissionResponse;
import com.example.demo.entity.ExecutionTask.TaskStatus;
import com.example.demo.service.TaskService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

@Slf4j
@RestController
@RequestMapping("/api/v1/tasks")
@RequiredArgsConstructor
public class TaskController {

    private final TaskService taskService;

    @PostMapping("/submit")
    public CompletableFuture<ResponseEntity<TaskSubmissionResponse>> submitCode(
            @Valid @RequestBody CodeSubmissionRequest request) {
        log.info("REST: Received code submission request from student: {}", request.getStudentId());
        return taskService.submitCodeAsync(request)
                .thenApply(response -> ResponseEntity
                        .status(HttpStatus.ACCEPTED)
                        .body(response));
    }

    @GetMapping("/{taskId}")
    public CompletableFuture<ResponseEntity<TaskDetailResponse>> getTaskById(
            @PathVariable UUID taskId) {
        log.debug("REST: Fetching task details for task: {}", taskId);
        return taskService.getTaskByIdAsync(taskId)
                .thenApply(ResponseEntity::ok);
    }

    @GetMapping("/students/{studentId}/tasks")
    public CompletableFuture<ResponseEntity<Page<TaskDetailResponse>>> getStudentTasks(
            @PathVariable UUID studentId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "submittedAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir) {
        log.debug("REST: Fetching tasks for student: {}, page: {}, size: {}", studentId, page, size);
        Sort sort = sortDir.equalsIgnoreCase("desc")
                ? Sort.by(sortBy).descending()
                : Sort.by(sortBy).ascending();
        Pageable pageable = PageRequest.of(page, size, sort);
        return taskService.getTasksByStudentIdAsync(studentId, pageable)
                .thenApply(ResponseEntity::ok);
    }

    @GetMapping("/students/{studentId}/tasks/status/{status}")
    public CompletableFuture<ResponseEntity<Page<TaskDetailResponse>>> getStudentTasksByStatus(
            @PathVariable UUID studentId,
            @PathVariable TaskStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "submittedAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir) {
        log.debug("REST: Fetching tasks for student: {} with status: {}", studentId, status);
        Sort sort = sortDir.equalsIgnoreCase("desc")
                ? Sort.by(sortBy).descending()
                : Sort.by(sortBy).ascending();
        Pageable pageable = PageRequest.of(page, size, sort);
        return taskService.getTasksByStudentIdAndStatusAsync(studentId, status, pageable)
                .thenApply(ResponseEntity::ok);
    }

    @GetMapping("/students/{studentId}/stats")
    public CompletableFuture<ResponseEntity<Map<String, Object>>> getStudentStats(
            @PathVariable UUID studentId) {
        log.debug("REST: Fetching stats for student: {}", studentId);
        return CompletableFuture.supplyAsync(() -> {
            double avgOptimization = taskService.getAverageOptimizationScore(studentId).orElse(0.0);
            double avgEfficiency = taskService.getAverageEfficiencyRating(studentId).orElse(0.0);
            long completedTasks = taskService.countCompletedTasksByStudent(studentId);
            return ResponseEntity.ok(Map.of(
                    "studentId", studentId,
                    "averageOptimizationScore", avgOptimization,
                    "averageEfficiencyRating", avgEfficiency,
                    "completedTasks", completedTasks
            ));
        });
    }
}
