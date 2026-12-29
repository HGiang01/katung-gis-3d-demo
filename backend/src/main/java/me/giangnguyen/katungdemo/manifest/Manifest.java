package me.giangnguyen.katungdemo.manifest;

import tools.jackson.databind.JsonNode;

import java.util.List;

/** The manifest.json file that the pipeline writes next to the finished tiles. */
public record Manifest(
        String slug,
        String name,
        String version,
        // west, south, east, north in degrees
        List<Double> bounds,
        List<Layer> layers
) {

    public record Layer(
            String kind,
            String name,
            String url,
            int sourceSrid,
            JsonNode options,
            List<Source> sources
    ) {
    }

    public record Source(String path, long sizeBytes, String sha256, Long pointCount) {
    }

}
