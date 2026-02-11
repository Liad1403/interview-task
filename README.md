# URL Shortener API

A RESTful URL shortening service with analytics and fraud prevention features.

## Features

- **URL Shortening**: Generate short URLs for any valid HTTP/HTTPS link
- **Duplicate Detection**: Return existing short URLs for previously shortened targets
- **Fraud Prevention**: Simulated fraud validation for all redirected links
- **Click Tracking**: Record all clicks with user agent, IP, and referrer data
- **Analytics**: Get detailed statistics on clicks with monthly breakdowns
- **Earnings Calculation**: Simple revenue model based on clicks
- **RESTful API**: Follow REST conventions for all endpoints

## Setup

### Prerequisites

- Node.js (v14+)
- MySQL database
- npm or yarn

### Installation

1. **Clone the repository**

   ```bash
   git clone <repository-url>
   cd url-shortener
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Configure environment variables**

   Create a `.env` file in the root directory with the following:

   ```
   DB_HOST=localhost
   DB_USER=your_db_user
   DB_PASSWORD=your_db_password
   DB_NAME=url_shortener
   PORT=3000
   ```

4. **Set up the database**

   Create a MySQL database with the name specified in your `.env` file. The application will automatically create the necessary tables on startup.

5. **Start the server**

   ```bash
   node src/app.js
   ```

   The server will start on http://localhost:3000 (or the port specified in your `.env` file).

## Architecture

### Directory Structure

```
url-shortener/
│
├── src/                   # Source code
│   ├── app.js            # Express app initialization
│   ├── connection.js     # Database connection setup
│   ├── controllers/      # Request handlers
│   │   └── shortener.controller.js
│   └── routes/           # API route definitions
│       └── shortener.routes.js
│
├── .env                  # Environment variables (not in repo)
└── package.json          # Project dependencies
```

### Component Interactions

1. **Express App (app.js)**
   - Configures Express middleware
   - Mounts route handlers
   - Starts HTTP server

2. **Database Connection (connection.js)**
   - Establishes MySQL connection
   - Exports database instance for queries

3. **Routes (shortener.routes.js)**
   - Defines API endpoints
   - Maps HTTP methods to controller functions

4. **Controllers (shortener.controller.js)**
   - Contains business logic
   - Handles database operations
   - Validates input
   - Formats responses

### Database Schema

The application uses two main tables:

1. **short_urls**
   - `id`: Primary key
   - `code`: Unique shortcode (7 characters)
   - `target_url`: Original URL to redirect to
   - `created_at`: Timestamp of creation

2. **clicks**
   - `id`: Primary key
   - `short_url_id`: Foreign key to short_urls
   - `ip_address`: Visitor's IP address
   - `user_agent`: Browser/client info
   - `referrer`: Where the visitor came from
   - `clicked_at`: Timestamp of the visit

## API Endpoints

### Create or Get Short URL

```
POST /links
```

**Request Body**:
```json
{
  "targetUrl": "https://example.com/long/path"
}
```

**Response** (new URL - status 201):
```json
{
  "code": "abc123d",
  "targetUrl": "https://example.com/long/path",
  "shortUrl": "http://localhost:3000/s/abc123d"
}
```

**Response** (existing URL - status 200):
```json
{
  "code": "abc123d",
  "targetUrl": "https://example.com/long/path",
  "shortUrl": "http://localhost:3000/s/abc123d",
  "isExisting": true
}
```

### Redirect to Target URL

```
GET /s/:code
```

- Redirects to the target URL (status 302)
- Performs fraud validation (100ms delay)
- Records visit data if validation passes
- Returns 403 if fraud validation fails
- Returns 404 if short code doesn't exist

### Get Global Analytics

```
GET /links
```

**Query Parameters**:
- `page`: Page number (default: 1)
- `limit`: Results per page (default: 10, max: 100)

**Response**:
```json
{
  "links": [
    {
      "code": "abc123d",
      "original_url": "https://example.com/long/path",
      "created_at": "2023-01-01T12:00:00Z",
      "total_clicks": 42,
      "total_earnings": 0.042,
      "monthly_breakdown": [
        {
          "month": "2023-01",
          "clicks": 20,
          "earnings": 0.02
        },
        {
          "month": "2023-02",
          "clicks": 22,
          "earnings": 0.022
        }
      ]
    }
  ],
  "pagination": {
    "total_links": 100,
    "total_pages": 10,
    "current_page": 1,
    "links_per_page": 10
  }
}
```

## Testing

### Using the REST Client

The project includes an `api.http` file that can be used with VS Code's REST Client extension to test all endpoints.

1. Install the "REST Client" extension in VS Code
2. Open `api.http`
3. Click on "Send Request" above any endpoint
4. View responses in the sidebar

### Testing with cURL

#### Create a short URL:
```bash
curl -X POST -H "Content-Type: application/json" -d '{"targetUrl":"https://example.com"}' http://localhost:3000/links
```

#### Follow a short link:
```bash
curl -v http://localhost:3000/s/YOUR_CODE
```

#### Get analytics:
```bash
curl http://localhost:3000/links
```

### Automated Testing

While this project doesn't include automated tests yet, you could add them using:
- **Jest/Mocha**: For unit and integration testing
- **Supertest**: For API testing

## AI Setup

### Integration Capabilities

This URL shortener API can be extended with AI capabilities:

1. **Smart Fraud Detection**:
   - Train an ML model to detect suspicious patterns
   - Replace the simulated validation with real AI-based detection

2. **Click Prediction**:
   - Use historical click data to predict traffic patterns
   - Implement a recommendation system for optimizing URLs

3. **Content Analysis**:
   - Analyze target URLs for content categorization
   - Implement a safety check for malicious destinations

### Implementation Notes

To extend this project with AI:

1. **Adding TensorFlow.js or similar library**:
   ```bash
   npm install @tensorflow/tfjs
   ```

2. **Create a model directory structure**:
   ```
   src/
   ├── models/
   │   ├── fraud-detection.js
   │   └── content-analyzer.js
   ```

3. **Configure model endpoints**:
   - Extend the controller with AI processing methods
   - Add training endpoints for authorized users

4. **Rules Engine Setup**:
   - Implement custom rule sets for content filtering
   - Add configurable thresholds for fraud detection

## License

MIT License

## Contributors

- Your Name