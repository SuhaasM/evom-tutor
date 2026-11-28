package com.example.demo.service;

import com.example.demo.entity.Student;
import com.example.demo.repository.StudentRepository;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;

@Slf4j
@Service
@RequiredArgsConstructor
public class StudentService {

    private final StudentRepository studentRepository;

    @Async
    @Transactional(readOnly = true)
    public CompletableFuture<Optional<Student>> findByIdAsync(UUID id) {
        log.debug("Fetching student asynchronously with id: {}", id);
        return CompletableFuture.completedFuture(studentRepository.findById(id));
    }

    @Async
    @Transactional(readOnly = true)
    public CompletableFuture<Student> getByIdAsync(UUID id) {
        log.debug("Getting student asynchronously with id: {}", id);
        return CompletableFuture.completedFuture(studentRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Student not found with id: " + id)));
    }

    @Async
    @Transactional(readOnly = true)
    public CompletableFuture<Optional<Student>> findByIdWithTasksAsync(UUID id) {
        log.debug("Fetching student with tasks asynchronously with id: {}", id);
        return CompletableFuture.completedFuture(studentRepository.findByIdWithTasks(id));
    }

    @Async
    @Transactional(readOnly = true)
    public CompletableFuture<Optional<Student>> findByUsernameAsync(String username) {
        log.debug("Fetching student asynchronously by username: {}", username);
        return CompletableFuture.completedFuture(studentRepository.findByUsername(username));
    }

    @Async
    @Transactional(readOnly = true)
    public CompletableFuture<Optional<Student>> findByStudentIdAsync(String studentId) {
        log.debug("Fetching student asynchronously by studentId: {}", studentId);
        return CompletableFuture.completedFuture(studentRepository.findByStudentId(studentId));
    }

    @Async
    @Transactional
    public CompletableFuture<Student> createStudentAsync(Student student) {
        log.debug("Creating student asynchronously: {}", student.getUsername());
        Student saved = studentRepository.save(student);
        log.info("Student created successfully with id: {}", saved.getId());
        return CompletableFuture.completedFuture(saved);
    }

    @Async
    @Transactional
    public CompletableFuture<Student> updateStudentAsync(UUID id, Student updatedStudent) {
        log.debug("Updating student asynchronously with id: {}", id);
        Student existing = studentRepository.findById(id)
                .orElseThrow(() -> new EntityNotFoundException("Student not found with id: " + id));

        if (updatedStudent.getDisplayName() != null) {
            existing.setDisplayName(updatedStudent.getDisplayName());
        }
        if (updatedStudent.getCurrentLevel() != null) {
            existing.setCurrentLevel(updatedStudent.getCurrentLevel());
        }
        if (updatedStudent.getTotalPoints() != null) {
            existing.setTotalPoints(updatedStudent.getTotalPoints());
        }
        if (updatedStudent.getTasksCompleted() != null) {
            existing.setTasksCompleted(updatedStudent.getTasksCompleted());
        }

        Student saved = studentRepository.save(existing);
        log.info("Student updated successfully with id: {}", saved.getId());
        return CompletableFuture.completedFuture(saved);
    }

    @Async
    @Transactional
    public CompletableFuture<Void> addPointsAsync(UUID studentId, long points) {
        log.debug("Adding {} points to student: {} asynchronously", points, studentId);
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new EntityNotFoundException("Student not found with id: " + studentId));

        student.setTotalPoints(student.getTotalPoints() + points);
        studentRepository.save(student);
        log.info("Added {} points to student: {}. New total: {}", points, studentId, student.getTotalPoints());
        return CompletableFuture.completedFuture(null);
    }

    @Async
    @Transactional
    public CompletableFuture<Void> incrementTasksCompletedAsync(UUID studentId) {
        log.debug("Incrementing tasks completed for student: {} asynchronously", studentId);
        Student student = studentRepository.findById(studentId)
                .orElseThrow(() -> new EntityNotFoundException("Student not found with id: " + studentId));

        student.setTasksCompleted(student.getTasksCompleted() + 1);
        studentRepository.save(student);
        log.info("Tasks completed incremented for student: {}. New count: {}", studentId, student.getTasksCompleted());
        return CompletableFuture.completedFuture(null);
    }

    @Transactional(readOnly = true)
    public boolean existsById(UUID id) {
        return studentRepository.existsById(id);
    }
}
