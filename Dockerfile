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

# Copy Next.js production files & assets
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

# Copy Python scripts and deep-learning weights specifically for server execution
COPY --from=builder /app/src/scripts ./src/scripts
COPY --from=builder /app/src/assets ./src/assets

# Preheat YOLOe model to pre-download MobileCLIP, fonts, and bake JIT caches into the image
RUN python3 -c "from ultralytics import YOLOE; import numpy as np; import cv2; import torch; torch.set_num_threads(1); dummy_img = np.zeros((100, 100, 3), dtype=np.uint8); cv2.imwrite('dummy.jpg', dummy_img); model = YOLOE('src/assets/yoloe-11s-seg.pt'); model.set_classes(['person']); model.predict('dummy.jpg', verbose=False); import os; os.remove('dummy.jpg')"

# Ensure non-root runtime user owns /app and cache directories
RUN chown -R node:node /app
USER node

EXPOSE 3000
CMD ["node", "server.js"]
