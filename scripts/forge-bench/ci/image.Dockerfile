# The jobs' image on every forge: git, redis-cli for the test shards, and Node, which
# GitHub-style actions (actions/checkout, cache, upload-artifact) need on Gitea and Forgejo.
FROM node:22-alpine
RUN apk add --no-cache git redis bash
