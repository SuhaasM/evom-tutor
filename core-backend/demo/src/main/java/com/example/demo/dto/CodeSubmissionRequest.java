package com.example.demo.dto;

import com.example.demo.entity.ExecutionTask.Language;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CodeSubmissionRequest {

    @NotNull(message = "Student ID is required")
    private UUID studentId;

    @NotBlank(message = "Challenge ID is required")
    private String challengeId;

    private String challengeTitle;

    @NotNull(message = "Programming language is required")
    private Language language;

    @NotBlank(message = "Code cannot be blank")
    @Size(min = 1, max = 100000, message = "Code length must be between 1 and 100,000 characters")
    private String code;
}
