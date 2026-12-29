package me.giangnguyen.katungdemo.project;

import me.giangnguyen.katungdemo.project.dto.LayerResponse;
import me.giangnguyen.katungdemo.project.dto.ProjectResponse;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class ProjectRepository {

    private final JdbcClient jdbcClient;

    public ProjectRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    public Optional<ProjectResponse> findProjectWithLayers(String slug, List<LayerResponse> layers) {
        return jdbcClient.sql("""
                        SELECT slug, name,
                               ST_XMin(footprint) AS west, ST_YMin(footprint) AS south,
                               ST_XMax(footprint) AS east, ST_YMax(footprint) AS north
                        FROM project
                        WHERE slug = :slug
                        """)
                .param("slug", slug)
                .query((row, rowNumber) -> new ProjectResponse(
                        row.getString("slug"),
                        row.getString("name"),
                        List.of(row.getDouble("west"), row.getDouble("south"),
                                row.getDouble("east"), row.getDouble("north")),
                        layers))
                .optional();
    }

    public List<LayerResponse> findActiveLayers(String slug) {
        return jdbcClient.sql("""
                        SELECT layer.kind, layer.name, layer.url, layer.options
                        FROM layer
                        JOIN project ON project.id = layer.project_id
                        WHERE project.slug = :slug AND layer.is_active
                        ORDER BY array_position(ARRAY['terrain', 'orthophoto', 'pointcloud'], layer.kind)
                        """)
                .param("slug", slug)
                .query((row, rowNumber) -> new LayerResponse(
                        row.getString("kind"),
                        row.getString("name"),
                        row.getString("url"),
                        row.getString("options")))
                .list();
    }

}
