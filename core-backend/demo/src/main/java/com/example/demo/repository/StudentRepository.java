package com.example.demo.repository;

import com.example.demo.entity.Student;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface StudentRepository extends JpaRepository<Student, UUID> {

    Optional<Student> findByStudentId(String studentId);

    Optional<Student> findByUsername(String username);

    Optional<Student> findByEmail(String email);

    @Query("SELECT s FROM Student s LEFT JOIN FETCH s.tasks WHERE s.id = :id")
    Optional<Student> findByIdWithTasks(@Param("id") UUID id);

    boolean existsByStudentId(String studentId);

    boolean existsByUsername(String username);

    boolean existsByEmail(String email);
}
