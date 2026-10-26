FROM node:18-bullseye

RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ca-certificates \
    git \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY environment/app/backend /app/backend
COPY environment/app/frontend /app/frontend
COPY environment/problem_assets /app/problem_assets

RUN cd /app/backend && npm install --no-audit --no-fund
RUN cd /app/frontend && npm install --no-audit --no-fund

EXPOSE 3000 5000

CMD ["/bin/bash"]
