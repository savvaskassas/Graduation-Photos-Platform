# Face Detection Service

Python FastAPI microservice for face detection and embedding extraction.

## Features

- Face detection using InsightFace
- Face embedding extraction (512-dimensional vectors)
- Bounding box coordinates
- Confidence scores
- RESTful API

## Setup

### 1. Create Virtual Environment

```bash
cd face-service
python -m venv venv

# Windows
venv\Scripts\activate

# Linux/Mac
source venv/bin/activate
```

### 2. Install Dependencies

```bash
pip install -r requirements.txt
```

### 3. Run the Service

```bash
# Development
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Production
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4
```

The service will be available at `http://localhost:8000`

## API Endpoints

### Health Check
```
GET /health
```

### Process Photo
```
POST /process-photo
Content-Type: multipart/form-data

Body:
  file: <image file>

Response:
{
  "success": true,
  "faces": [
    {
      "faceIndex": 0,
      "boundingBox": {
        "x": 120,
        "y": 80,
        "width": 140,
        "height": 140
      },
      "confidence": 0.98,
      "embeddingVector": [0.182, -0.224, ...]
    }
  ]
}
```

## Face Detection Model

This service uses **InsightFace** with the `buffalo_l` model for:
- High-accuracy face detection
- 512-dimensional face embeddings
- Fast inference on CPU

### Model Features:
- Detects multiple faces per image
- Returns precise bounding boxes
- Extracts normalized embeddings
- Suitable for face matching/recognition

## Development Mode

If InsightFace models fail to download or initialize, the service falls back to **mock mode** using OpenCV's Haar Cascade detector with random embeddings. This is useful for:
- Development without GPU
- Testing the integration
- Quick prototyping

**Note:** Replace mock mode with production models before deploying.

## Configuration

Environment variables (optional):
- `HOST`: Server host (default: 0.0.0.0)
- `PORT`: Server port (default: 8000)
- `WORKERS`: Number of workers (production)

## Docker Support (Optional)

```dockerfile
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app/ ./app/

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
```

Build and run:
```bash
docker build -t face-service .
docker run -p 8000:8000 face-service
```

## Testing

Test the service:
```bash
curl -X POST "http://localhost:8000/process-photo" \
  -H "accept: application/json" \
  -H "Content-Type: multipart/form-data" \
  -F "file=@test_image.jpg"
```

## Production Considerations

1. **GPU Support**: Install `onnxruntime-gpu` for faster inference
2. **Model Caching**: Models are cached after first download
3. **Load Balancing**: Run multiple workers
4. **Monitoring**: Add logging and metrics
5. **Error Handling**: Implement retry logic
6. **Security**: Add authentication if needed

## Troubleshooting

### InsightFace Models Not Downloading

If models fail to download:
1. Check internet connection
2. Manually download models from InsightFace repo
3. Place in `~/.insightface/models/`

### Low Performance

- Use GPU with `CUDAExecutionProvider`
- Reduce `det_size` for faster processing
- Increase worker count

### Memory Issues

- Process images in batches
- Reduce image resolution before processing
- Limit concurrent requests

## License

Private - Part of Graduation Photos Platform
