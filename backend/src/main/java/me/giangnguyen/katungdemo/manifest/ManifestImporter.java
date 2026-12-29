package me.giangnguyen.katungdemo.manifest;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.nio.file.Path;
import java.util.List;

@Service
public class ManifestImporter {

    private static final List<String> LAYER_KINDS = List.of("orthophoto", "pointcloud", "terrain");

    private final ManifestRepository manifestRepository;
    private final JsonMapper jsonMapper;

    public ManifestImporter(ManifestRepository manifestRepository, JsonMapper jsonMapper) {
        this.manifestRepository = manifestRepository;
        this.jsonMapper = jsonMapper;
    }

    /** Saves the project and its layers, then makes this version the active one. */
    @Transactional
    public void importFrom(Path file) {
        Manifest manifest = jsonMapper.readValue(file.toFile(), Manifest.class);
        requireCompleteManifest(manifest);

        long projectId = manifestRepository.saveProject(manifest);
        for (Manifest.Layer layer : manifest.layers()) {
            long layerId = manifestRepository.saveLayer(projectId, manifest.version(), layer);

            manifestRepository.deleteSources(layerId);
            layer.sources().forEach(source -> manifestRepository.saveSource(layerId, source));
        }

        activate(manifest.slug(), manifest.version());
    }

    /** Switches a project to a version that was imported before. */
    @Transactional
    public void activate(String slug, String version) {
        // the database allows only one active layer of each kind, so the old ones go first
        manifestRepository.deactivateLayers(slug);
        int activatedLayers = manifestRepository.activateLayers(slug, version);

        // the exception rolls the transaction back, so the old version stays active
        if (activatedLayers == 0) {
            throw new IllegalArgumentException("Version was never imported: " + slug + ":" + version);
        }
    }

    // only what the database constraints cannot see; they reject the other missing values
    private void requireCompleteManifest(Manifest manifest) {
        List<String> kinds = manifest.layers().stream().map(Manifest.Layer::kind).sorted().toList();
        if (!kinds.equals(LAYER_KINDS)) {
            throw new IllegalArgumentException("Manifest needs exactly the layers " + LAYER_KINDS + ", got " + kinds);
        }

        List<Double> bounds = manifest.bounds();
        if (bounds.size() != 4 || bounds.get(0) >= bounds.get(2) || bounds.get(1) >= bounds.get(3)) {
            throw new IllegalArgumentException("Bounds must be west, south, east, north, got " + bounds);
        }
    }

}
