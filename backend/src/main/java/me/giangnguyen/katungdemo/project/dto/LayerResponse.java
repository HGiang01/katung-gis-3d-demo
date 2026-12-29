package me.giangnguyen.katungdemo.project.dto;

import com.fasterxml.jackson.annotation.JsonRawValue;

public record LayerResponse(
        String kind,
        String name,
        String url,
        // already JSON in the database
        @JsonRawValue String options
) {
}
