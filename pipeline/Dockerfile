FROM condaforge/miniforge3:26.9.4-2

COPY environment.yml /tmp/environment.yml
RUN mamba env create -f /tmp/environment.yml && mamba clean -afy

# conda activation scripts do not run in "docker compose run", so set what they would set
ENV PATH=/opt/conda/envs/webgis/bin:$PATH \
    GDAL_DATA=/opt/conda/envs/webgis/share/gdal \
    PROJ_DATA=/opt/conda/envs/webgis/share/proj
