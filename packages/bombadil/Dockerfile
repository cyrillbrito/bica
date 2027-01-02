# Bica's built client and server, Chromium, and Bombadil, which comes with the
# npm package for arm64 and x64. `src/` is mounted when it runs, so a changed
# rule needs no new image.
FROM oven/bun:1.5.0-debian
RUN apt-get update \
  && apt-get install -y --no-install-recommends chromium git ca-certificates procps fonts-liberation \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /bica
COPY . .
RUN --mount=type=cache,target=/root/.bun/install/cache \
  bun install --frozen-lockfile --ignore-scripts \
    --filter @bica/bombadil --filter @bica/client
# Unminified, so an error's stack names the component it came from.
RUN bun run build --minify false
