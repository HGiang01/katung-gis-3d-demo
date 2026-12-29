CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE project (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug       text NOT NULL UNIQUE,
  name       text NOT NULL,
  footprint  geometry(Polygon, 4326) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE layer (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_id     bigint NOT NULL REFERENCES project(id),
  kind           text NOT NULL CHECK (kind IN ('orthophoto', 'pointcloud', 'terrain')),
  name           text NOT NULL,
  version        text NOT NULL,
  url            text NOT NULL,
  source_srid    integer NOT NULL,
  options        jsonb NOT NULL DEFAULT '{}',   -- zoom levels, point count, min and max height
  is_active      boolean NOT NULL DEFAULT false,
  UNIQUE (project_id, kind, version)
);

-- each project uses one version of each kind of layer at a time
CREATE UNIQUE INDEX layer_one_active ON layer (project_id, kind) WHERE is_active;

-- which source files each layer was made from
CREATE TABLE layer_source (
  layer_id    bigint NOT NULL REFERENCES layer(id) ON DELETE CASCADE,
  path        text NOT NULL,
  size_bytes  bigint NOT NULL,
  sha256      text NOT NULL,
  point_count bigint,
  PRIMARY KEY (layer_id, path)
);
