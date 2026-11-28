package com.example.demo.dto;

import com.example.demo.entity.ExecutionTask.Language;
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
public class AiEngineExecutionRequest {

    private UUID taskId;
    private UUID studentId;
    private String challengeId;
    private String challengeTitle;
    private Language language;
    private String submittedCode;
    private LocalDateTime submittedAt;
}
