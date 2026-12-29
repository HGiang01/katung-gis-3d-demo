package me.giangnguyen.katungdemo.project;

import me.giangnguyen.katungdemo.project.dto.LayerResponse;
import me.giangnguyen.katungdemo.project.dto.ProjectResponse;
import me.giangnguyen.katungdemo.project.exception.ProjectNotFoundException;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ProjectService {

    private final ProjectRepository projectRepository;

    public ProjectService(ProjectRepository projectRepository) {
        this.projectRepository = projectRepository;
    }

    public ProjectResponse getProject(String slug) {
        List<LayerResponse> activeLayers = projectRepository.findActiveLayers(slug);

        return projectRepository.findProjectWithLayers(slug, activeLayers)
                .orElseThrow(() -> new ProjectNotFoundException(slug));
    }

}
