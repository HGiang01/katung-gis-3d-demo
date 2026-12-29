package me.giangnguyen.katungdemo.manifest;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

public final class ManifestFixture {

    private ManifestFixture() {
    }

    /** Writes a valid manifest of the project "demo" and returns its path. */
    public static Path writeManifest(Path directory, String version) throws IOException {
        String layer = """
                {"kind": "%s", "name": "Layer", "url": "/tiles/%s", "sourceSrid": 9217, "options": %s,
                 "sources": [{"path": "/source/a", "sizeBytes": 5, "sha256": "abc", "pointCount": null}]}""";
        String manifest = """
                {"slug": "demo", "name": "Demo project", "version": "%s", "bounds": [108.5, 14.0, 108.6, 14.1],
                 "layers": [%s, %s, %s]}""".formatted(
                version,
                layer.formatted("pointcloud", version, "{}"),
                layer.formatted("orthophoto", version, "{\"minZoom\": 13, \"maxZoom\": 21}"),
                layer.formatted("terrain", version, "{}"));

        return Files.writeString(directory.resolve(version + ".json"), manifest);
    }

}
