package me.giangnguyen.katungdemo.project.dto;

import java.util.List;

public record ProjectResponse(
        String slug,
        String name,
        // west, south, east, north in degrees
        List<Double> bounds,
        List<LayerResponse> layers
) {
}
