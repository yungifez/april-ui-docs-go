FROM node:22-bookworm-slim AS assets
WORKDIR /workspace
COPY april-ui-go/package*.json ./april-ui-go/
COPY april-ui-docs-go/package*.json ./april-ui-docs-go/
RUN cd april-ui-go && npm ci
RUN cd april-ui-docs-go && npm ci
COPY april-ui-go ./april-ui-go
COPY april-ui-docs-go ./april-ui-docs-go
RUN cd april-ui-go && npm run build
RUN cd april-ui-docs-go && npm run build

FROM golang:1.27-bookworm AS build
WORKDIR /workspace
COPY --from=assets /workspace/april-ui-go ./april-ui-go
COPY --from=assets /workspace/april-ui-docs-go ./april-ui-docs-go
RUN cd april-ui-docs-go && CGO_ENABLED=0 go build -trimpath -o /april-ui-docs-go .

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=build /april-ui-docs-go /usr/local/bin/april-ui-docs-go
ENV APP_ENV=production APP_DEBUG=false CACHE_STORE=memory SESSION_DRIVER=memory QUEUE_CONNECTION=sync FEATURE_STORE=memory WORKFLOW_STORE=memory MAIL_MAILER=log
EXPOSE 8080
USER 10001
CMD ["april-ui-docs-go", "serve", "--host", "0.0.0.0", "--port", "8080"]
