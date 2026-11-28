# =========================================================
# Stage 1: Install Node.js Dependencies
# =========================================================
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# =========================================================
# Stage 2: Build the Next.js Application
# =========================================================
FROM node:22-bookworm-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV DOCKER_BUILD=true
RUN npm run build

# =========================================================
# Stage 3: Lightweight Production Runner (Node + Python ML)
# =========================================================
FROM node:22-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Set cache directories inside /app/.cache so non-root user can access them
ENV YOLO_CONFIG_DIR=/app/.cache/ultralytics
ENV TORCH_HOME=/app/.cache/torch
ENV XDG_CACHE_HOME=/app/.cache

# Install Python 3, pip, venv, git, and critical OpenCV graphics dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    python3-venv \
    git \
    libgl1-mesa-glx \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# Set up an isolated, secure Python Virtual Environment inside /opt/venv
RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

# Install lightweight CPU-only PyTorch (keeps image slim), Ultralytics, and OpenAI's CLIP
RUN pip3 install --no-cache-dir --upgrade pip && \
    pip3 install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu && \
    pip3 install --no-cache-dir ultralytics "git+https://github.com/openai/CLIP.git"

# ---------------------------------------------------------
# ML Pre-warming & Weights Caching Layer (Permanent Docker Cache)
# ---------------------------------------------------------
# Prepare /app directories with node user ownership
RUN mkdir -p /app/src/assets /app/src/scripts /app/.cache && chown -R node:node /app

# Copy only the ML scripts and tracked YOLOe weights (rarely changed)
COPY --chown=node:node src/scripts /app/src/scripts
COPY --chown=node:node src/assets/yoloe-11s-seg.pt /app/src/assets/yoloe-11s-seg.pt

# Preheat YOLOe model: downloads MobileCLIP (~600MB) & fonts ONCE, baked into this cached layer
RUN python3 -c "from ultralytics import YOLOE; import numpy as np; import cv2; import torch; torch.set_num_threads(1); dummy_img = np.zeros((100, 100, 3), dtype=np.uint8); cv2.imwrite('dummy.jpg', dummy_img); model = YOLOE('/app/src/assets/yoloe-11s-seg.pt'); model.set_classes(['person']); model.predict('dummy.jpg', verbose=False); import os; os.remove('dummy.jpg')" && \
    chown -R node:node /app

# ---------------------------------------------------------
# Next.js Application Layer (Only this small layer changes on code edits)
# ---------------------------------------------------------
COPY --chown=node:node --from=builder /app/public ./public
COPY --chown=node:node --from=builder /app/.next/standalone ./
COPY --chown=node:node --from=builder /app/.next/static ./.next/static

USER node

EXPOSE 3000
CMD ["node", "server.js"]
