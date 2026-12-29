package me.giangnguyen.katungdemo.manifest;

import me.giangnguyen.katungdemo.PostgisTestConfiguration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@Import(PostgisTestConfiguration.class)
class ManifestImporterTest {

    @Autowired
    ManifestImporter manifestImporter;

    @Autowired
    ManifestCommand manifestCommand;

    @Autowired
    JdbcClient jdbcClient;

    @TempDir
    Path directory;

    @BeforeEach
    void emptyDatabase() {
        jdbcClient.sql("TRUNCATE project CASCADE").update();
    }

    @Test
    void importsThreeActiveLayers() throws IOException {
        manifestImporter.importFrom(writeManifest("v1"));

        assertThat(activeLayers()).containsExactly("orthophoto v1", "pointcloud v1", "terrain v1");
        assertThat(count("layer_source")).isEqualTo(3);
        assertThat(jdbcClient.sql("SELECT ST_AsText(footprint) FROM project").query(String.class).single())
                .isEqualTo("POLYGON((108.5 14,108.5 14.1,108.6 14.1,108.6 14,108.5 14))");
        assertThat(jdbcClient.sql("SELECT options ->> 'maxZoom' FROM layer WHERE kind = 'orthophoto'")
                .query(String.class).single()).isEqualTo("21");
    }

    @Test
    void importingTwiceDoesNotDuplicate() throws IOException {
        manifestImporter.importFrom(writeManifest("v1"));

        // the second manifest has a new name and a new source file for every layer
        Path changed = writeManifest("v1");
        Files.writeString(changed, Files.readString(changed)
                .replace("Demo project", "Renamed").replace("/source/a", "/source/b"));
        manifestImporter.importFrom(changed);

        assertThat(count("project")).isEqualTo(1);
        assertThat(count("layer")).isEqualTo(3);
        assertThat(jdbcClient.sql("SELECT name FROM project").query(String.class).single()).isEqualTo("Renamed");
        assertThat(jdbcClient.sql("SELECT path FROM layer_source").query(String.class).list())
                .containsExactly("/source/b", "/source/b", "/source/b");
    }

    @Test
    void newVersionDeactivatesOldOne() throws IOException {
        manifestImporter.importFrom(writeManifest("v1"));
        manifestImporter.importFrom(writeManifest("v2"));

        assertThat(count("layer")).isEqualTo(6);
        assertThat(activeLayers()).containsExactly("orthophoto v2", "pointcloud v2", "terrain v2");
    }

    @Test
    void activateSwitchesBackToOldVersion() throws IOException {
        manifestImporter.importFrom(writeManifest("v1"));
        manifestImporter.importFrom(writeManifest("v2"));

        manifestImporter.activate("demo", "v1");

        assertThat(activeLayers()).containsExactly("orthophoto v1", "pointcloud v1", "terrain v1");
    }

    @Test
    void activatingUnknownVersionKeepsCurrentOne() throws IOException {
        manifestImporter.importFrom(writeManifest("v1"));

        assertThatThrownBy(() -> manifestImporter.activate("demo", "v9")).hasMessageContaining("demo:v9");
        assertThat(activeLayers()).containsExactly("orthophoto v1", "pointcloud v1", "terrain v1");
    }

    @Test
    void invalidManifestLeavesDatabaseUnchanged() throws IOException {
        manifestImporter.importFrom(writeManifest("v1"));

        Path withoutTerrain = writeManifest("v2");
        Files.writeString(withoutTerrain, Files.readString(withoutTerrain).replace("\"terrain\"", "\"orthophoto\""));
        // passes the checks in Java, but the last insert breaks a database constraint
        Path withoutChecksum = writeManifest("v3");
        String manifest = Files.readString(withoutChecksum);
        int lastChecksum = manifest.lastIndexOf("\"abc\"");
        Files.writeString(withoutChecksum, manifest.substring(0, lastChecksum) + "null"
                + manifest.substring(lastChecksum + 5));

        assertThatThrownBy(() -> manifestImporter.importFrom(withoutTerrain)).hasMessageContaining("terrain");
        assertThatThrownBy(() -> manifestImporter.importFrom(withoutChecksum)).hasMessageContaining("sha256");

        assertThat(count("layer")).isEqualTo(3);
        assertThat(count("layer_source")).isEqualTo(3);
        assertThat(activeLayers()).containsExactly("orthophoto v1", "pointcloud v1", "terrain v1");
    }

    @Test
    void commandLineImportsAndActivates() throws IOException {
        manifestCommand.run(new DefaultApplicationArguments("--import-manifest=" + writeManifest("v1")));
        manifestCommand.run(new DefaultApplicationArguments("--import-manifest=" + writeManifest("v2")));
        manifestCommand.run(new DefaultApplicationArguments("--activate=demo:v1"));

        assertThat(activeLayers()).containsExactly("orthophoto v1", "pointcloud v1", "terrain v1");
        assertThatThrownBy(() -> manifestCommand.run(new DefaultApplicationArguments("--activate=demo")))
                .hasMessageContaining("<slug>:<version>");
    }

    private List<String> activeLayers() {
        return jdbcClient.sql("SELECT kind || ' ' || version FROM layer WHERE is_active ORDER BY kind")
                .query(String.class).list();
    }

    private long count(String table) {
        return jdbcClient.sql("SELECT count(*) FROM " + table).query(Long.class).single();
    }

    private Path writeManifest(String version) throws IOException {
        String layer = """
                {"kind": "%s", "name": "Layer", "url": "/tiles/%s", "sourceSrid": 9217, "options": %s,
                 "sources": [{"path": "/source/a", "sizeBytes": 5, "sha256": "abc", "pointCount": null}]}""";
        String manifest = """
                {"slug": "demo", "name": "Demo project", "version": "%s", "bounds": [108.5, 14.0, 108.6, 14.1],
                 "layers": [%s, %s, %s]}""".formatted(
                version,
                layer.formatted("terrain", version, "{}"),
                layer.formatted("orthophoto", version, "{\"minZoom\": 13, \"maxZoom\": 21}"),
                layer.formatted("pointcloud", version, "{}"));

        return Files.writeString(directory.resolve(version + ".json"), manifest);
    }

}
