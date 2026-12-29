package me.giangnguyen.katungdemo.project.exception;

public class ProjectNotFoundException extends RuntimeException {

    public ProjectNotFoundException(String slug) {
        super("Project not found: " + slug);
    }

}
