package me.giangnguyen.katungdemo.project;

import me.giangnguyen.katungdemo.PostgisTestConfiguration;
import me.giangnguyen.katungdemo.manifest.ManifestFixture;
import me.giangnguyen.katungdemo.manifest.ManifestImporter;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.json.JsonCompareMode;
import org.springframework.test.web.servlet.MockMvc;

import java.io.IOException;
import java.nio.file.Path;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Import(PostgisTestConfiguration.class)
class ProjectApiTest {

    @Autowired
    MockMvc mockMvc;

    @Autowired
    ManifestImporter manifestImporter;

    @TempDir
    Path directory;

    @BeforeEach
    void importTwoVersions() throws IOException {
        manifestImporter.importFrom(ManifestFixture.writeManifest(directory, "v1"));
        manifestImporter.importFrom(ManifestFixture.writeManifest(directory, "v2"));
    }

    @Test
    void returnsProjectWithActiveLayers() throws Exception {
        // strict: also checks the order of the layers and that there are no other fields
        mockMvc.perform(get("/api/projects/demo"))
                .andExpect(status().isOk())
                .andExpect(content().json("""
                        {
                          "slug": "demo",
                          "name": "Demo project",
                          "bounds": [108.5, 14.0, 108.6, 14.1],
                          "layers": [
                            {"kind": "terrain", "name": "Layer", "url": "/tiles/v2", "options": {}},
                            {"kind": "orthophoto", "name": "Layer", "url": "/tiles/v2",
                             "options": {"minZoom": 13, "maxZoom": 21}},
                            {"kind": "pointcloud", "name": "Layer", "url": "/tiles/v2", "options": {}}
                          ]
                        }
                        """, JsonCompareMode.STRICT));
    }

    @Test
    void unknownSlugReturns404() throws Exception {
        mockMvc.perform(get("/api/projects/unknown")).andExpect(status().isNotFound());
    }

    @Test
    void responseNeverContainsSourcePaths() throws Exception {
        mockMvc.perform(get("/api/projects/demo"))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString("/source"))));
    }

}
