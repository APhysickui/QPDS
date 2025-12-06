# Tech Stack & Build System

## Backend
- Python 3.8+
- Flask (REST API framework)
- Flask-CORS for cross-origin support
- NumPy for numerical computations
- Dataclasses for structured data models

## Frontend
- Vanilla HTML/CSS/JavaScript (current)
- Vue 3 + Vite (planned migration)
- Element Plus UI components
- TailwindCSS for styling
- Chart.js for visualizations

## Infrastructure
- Docker + Docker Compose for containerization
- PostgreSQL for data persistence
- Redis for caching
- Gunicorn for production WSGI server

## Testing
- pytest for unit tests
- pytest-cov for coverage
- pytest-benchmark for performance testing

## Code Quality
- black for formatting
- flake8 for linting
- mypy for type checking

## Common Commands

### Setup
```bash
python3 -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

### Run Backend (Development)
```bash
python3 run.py
# Or manually:
python -m backend.api.app
```
Backend runs on http://localhost:8080 by default.

### Run Tests
```bash
pytest                              # Run all tests
pytest tests/test_hand_evaluator.py # Specific module
pytest -v                           # Verbose output
pytest -k "factor"                  # Pattern matching
```

### Docker
```bash
docker-compose up                   # Start all services
```

### Code Quality
```bash
black backend/                      # Format code
flake8 backend/                     # Lint
mypy backend/                       # Type check
```

## Environment Variables
- `PORT` - API port (default: 8080)
- `DEBUG` - Enable debug mode (true/false)
- `REDIS_URL` - Redis connection string
- `DATABASE_URL` - PostgreSQL connection string
