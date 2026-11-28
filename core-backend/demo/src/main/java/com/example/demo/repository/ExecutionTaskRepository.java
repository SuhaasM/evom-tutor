package com.example.demo.repository;

import com.example.demo.entity.ExecutionTask;
import com.example.demo.entity.ExecutionTask.Language;
import com.example.demo.entity.ExecutionTask.TaskStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ExecutionTaskRepository extends JpaRepository<ExecutionTask, UUID> {

    Page<ExecutionTask> findByStudentId(UUID studentId, Pageable pageable);

    Page<ExecutionTask> findByStudentIdAndStatus(UUID studentId, TaskStatus status, Pageable pageable);

    Page<ExecutionTask> findByChallengeId(String challengeId, Pageable pageable);

    List<ExecutionTask> findByStatus(TaskStatus status);

    List<ExecutionTask> findByStatusIn(List<TaskStatus> statuses);

    Optional<ExecutionTask> findByIdAndStudentId(UUID id, UUID studentId);

    @Query("SELECT t FROM ExecutionTask t JOIN FETCH t.student WHERE t.id = :id")
    Optional<ExecutionTask> findByIdWithStudent(@Param("id") UUID id);

    @Query("SELECT AVG(t.optimizationScore) FROM ExecutionTask t WHERE t.student.id = :studentId AND t.status = 'COMPLETED' AND t.optimizationScore IS NOT NULL")
    Optional<Double> calculateAverageOptimizationScoreByStudentId(@Param("studentId") UUID studentId);

    @Query("SELECT AVG(t.efficiencyRating) FROM ExecutionTask t WHERE t.student.id = :studentId AND t.status = 'COMPLETED' AND t.efficiencyRating IS NOT NULL")
    Optional<Double> calculateAverageEfficiencyRatingByStudentId(@Param("studentId") UUID studentId);

    long countByStudentIdAndStatus(UUID studentId, TaskStatus status);

    long countByStudentIdAndAllTestCasesPassed(UUID studentId, Boolean allTestCasesPassed);

    Page<ExecutionTask> findByStudentIdAndLanguage(UUID studentId, Language language, Pageable pageable);
}
