package me.giangnguyen.katungdemo.manifest;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class ManifestRepository {

    private final JdbcClient jdbcClient;

    public ManifestRepository(JdbcClient jdbcClient) {
        this.jdbcClient = jdbcClient;
    }

    /** Also locks the project row, so that two imports of one project run one after the other. */
    public long saveProject(Manifest manifest) {
        return jdbcClient.sql("""
                        INSERT INTO project (slug, name, footprint)
                        VALUES (:slug, :name, ST_MakeEnvelope(:west, :south, :east, :north, 4326))
                        ON CONFLICT (slug) DO UPDATE
                        SET name = excluded.name, footprint = excluded.footprint
                        RETURNING id
                        """)
                .param("slug", manifest.slug())
                .param("name", manifest.name())
                .param("west", manifest.bounds().get(0))
                .param("south", manifest.bounds().get(1))
                .param("east", manifest.bounds().get(2))
                .param("north", manifest.bounds().get(3))
                .query(Long.class)
                .single();
    }

    public long saveLayer(long projectId, String version, Manifest.Layer layer) {
        return jdbcClient.sql("""
                        INSERT INTO layer (project_id, kind, name, version, url, source_srid, options)
                        VALUES (:projectId, :kind, :name, :version, :url, :sourceSrid, CAST(:options AS jsonb))
                        ON CONFLICT (project_id, kind, version) DO UPDATE
                        SET name = excluded.name, url = excluded.url,
                            source_srid = excluded.source_srid, options = excluded.options
                        RETURNING id
                        """)
                .param("projectId", projectId)
                .param("kind", layer.kind())
                .param("name", layer.name())
                .param("version", version)
                .param("url", layer.url())
                .param("sourceSrid", layer.sourceSrid())
                .param("options", layer.options().toString())
                .query(Long.class)
                .single();
    }

    public void deleteSources(long layerId) {
        jdbcClient.sql("DELETE FROM layer_source WHERE layer_id = :layerId")
                .param("layerId", layerId)
                .update();
    }

    public void saveSource(long layerId, Manifest.Source source) {
        jdbcClient.sql("""
                        INSERT INTO layer_source (layer_id, path, size_bytes, sha256, point_count)
                        VALUES (:layerId, :path, :sizeBytes, :sha256, :pointCount)
                        """)
                .param("layerId", layerId)
                .param("path", source.path())
                .param("sizeBytes", source.sizeBytes())
                .param("sha256", source.sha256())
                .param("pointCount", source.pointCount())
                .update();
    }

    public void deactivateLayers(String slug) {
        jdbcClient.sql("""
                        UPDATE layer SET is_active = false
                        WHERE is_active AND project_id = (SELECT id FROM project WHERE slug = :slug)
                        """)
                .param("slug", slug)
                .update();
    }

    /** Returns the number of layers that this version has. */
    public int activateLayers(String slug, String version) {
        return jdbcClient.sql("""
                        UPDATE layer SET is_active = true
                        WHERE version = :version AND project_id = (SELECT id FROM project WHERE slug = :slug)
                        """)
                .param("version", version)
                .param("slug", slug)
                .update();
    }

}
