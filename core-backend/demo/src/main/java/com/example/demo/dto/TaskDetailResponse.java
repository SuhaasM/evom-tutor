package com.example.demo.dto;

import com.example.demo.entity.ExecutionTask.Language;
import com.example.demo.entity.ExecutionTask.TaskStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class TaskDetailResponse {

    private UUID taskId;
    private UUID studentId;
    private String studentUsername;
    private String challengeId;
    private String challengeTitle;
    private Language language;
    private String submittedCode;
    private TaskStatus status;
    private String executionOutput;
    private String errorMessage;
    private Long cpuTimeMicros;
    private Long memoryBytesUsed;
    private String timeComplexity;
    private String spaceComplexity;
    private Double optimizationScore;
    private Double efficiencyRating;
    private Long pointsAwarded;
    private String expectedOutput;
    private String actualOutput;
    private Boolean allTestCasesPassed;
    private Integer totalTestCases;
    private Integer passedTestCases;
    private String feedbackSummary;
    private String aiGuidance;
    private LocalDateTime submittedAt;
    private LocalDateTime executionStartedAt;
    private LocalDateTime executionCompletedAt;
}
