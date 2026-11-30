package com.aprendeaprogramar.course;

import java.time.Duration;

import com.aprendeaprogramar.course.CourseDtos.CourseOverview;
import com.aprendeaprogramar.course.CourseDtos.LessonDetail;
import com.aprendeaprogramar.course.CourseDtos.Solution;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class CourseController {

    private static final CacheControl CACHE = CacheControl.maxAge(Duration.ofMinutes(5)).cachePublic();

    private final CourseService service;

    public CourseController(CourseService service) {
        this.service = service;
    }

    @GetMapping("/course")
    public ResponseEntity<CourseOverview> course() {
        return ResponseEntity.ok().cacheControl(CACHE).body(service.overview());
    }

    @GetMapping("/lessons/{id}")
    public ResponseEntity<LessonDetail> lesson(@PathVariable String id) {
        return ResponseEntity.ok().cacheControl(CACHE).body(service.lesson(id));
    }

    @GetMapping("/exercises/{id}/solution")
    public Solution solution(@PathVariable String id) {
        return service.solution(id);
    }

    /** Estructura de la solución sin el código de cada paso: pista intermedia que no resta XP. */
    @GetMapping("/exercises/{id}/outline")
    public Solution outline(@PathVariable String id) {
        Solution s = service.solution(id);
        return new Solution(s.exerciseId(), SolutionOutline.of(s.code()));
    }
}
