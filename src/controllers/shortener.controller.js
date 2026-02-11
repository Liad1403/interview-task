const db = require("../connection");

function isValidHttpUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function randomBase62(length = 7) {
  const alphabet =
    "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let out = "";
  for (let i = 0; i < length; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

// Simulated fraud validation that takes 100ms to complete
function validateUrlForFraud(url, userAgent, ipAddress) {
  console.log('Fraud validation called with:', { url, userAgent, ipAddress });
  return new Promise((resolve) => {
    setTimeout(() => {
      // For simulation purposes, let's pass validation for all links
      // In a real implementation, this would contain actual fraud detection logic
      const isValid = true;
      console.log('Fraud validation result:', isValid);
      resolve(isValid);
    }, 100);
  });
}

function ensureShortUrlsTable() {
  db.query(
    `CREATE TABLE IF NOT EXISTS short_urls (
      id INT AUTO_INCREMENT PRIMARY KEY,
      code VARCHAR(32) NOT NULL UNIQUE,
      target_url TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`,
    (err) => {
      if (err) {
        // eslint-disable-next-line no-console
        console.error("Failed to ensure short_urls table:", err.message);
      }
    },
  );
}

function ensureClicksTable() {
  db.query(
    `CREATE TABLE IF NOT EXISTS clicks (
      id INT AUTO_INCREMENT PRIMARY KEY,
      short_url_id INT NOT NULL,
      ip_address VARCHAR(45),
      user_agent TEXT,
      referrer TEXT,
      clicked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (short_url_id) REFERENCES short_urls(id)
    )`,
    (err) => {
      if (err) {
        // eslint-disable-next-line no-console
        console.error("Failed to ensure clicks table:", err.message);
      }
    },
  );
}

ensureShortUrlsTable();
ensureClicksTable();

// POST /links - Create a short URL or return existing one
const createShortUrl = (req, res) => {
  const { targetUrl } = req.body || {};

  if (!targetUrl || typeof targetUrl !== "string") {
    return res.status(400).json({ error: "targetUrl is required" });
  }
  if (!isValidHttpUrl(targetUrl)) {
    return res
      .status(400)
      .json({ error: "targetUrl must be a valid http(s) URL" });
  }

  const baseUrl = `${req.protocol}://${req.get("host")}`;

  // First, check if the target URL already exists in our database
  db.query(
    "SELECT code FROM short_urls WHERE target_url = ? LIMIT 1",
    [targetUrl],
    (err, results) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      // If the URL already exists, return the existing short URL
      if (results && results.length > 0) {
        const existingCode = results[0].code;
        return res.status(200).json({
          code: existingCode,
          targetUrl,
          shortUrl: `${baseUrl}/s/${existingCode}`,
          isExisting: true
        });
      }

      // If URL doesn't exist, create a new short URL
      const attemptInsert = (attempt = 1) => {
        const code = randomBase62(7);
        db.query(
          "INSERT INTO short_urls (code, target_url) VALUES (?, ?)",
          [code, targetUrl],
          (err) => {
            if (err) {
              // ER_DUP_ENTRY
              if (err.code === "ER_DUP_ENTRY" && attempt < 5) {
                return attemptInsert(attempt + 1);
              }
              return res.status(500).json({ error: err.message });
            }

            return res.status(201).json({
              code,
              targetUrl,
              shortUrl: `${baseUrl}/s/${code}`,
            });
          }
        );
      };

      attemptInsert();
    }
  );
};

// GET /s/:code
const redirectToTarget = async (req, res) => {
  const { code } = req.params;
  const ipAddress = req.ip || req.connection.remoteAddress;
  const userAgent = req.headers["user-agent"];
  const referrer = req.headers.referer || req.headers.referrer;

  console.log('Redirect request:', { code, ipAddress, userAgent, referrer });

  // Find the short URL record
  db.query(
    "SELECT id, target_url FROM short_urls WHERE code = ? LIMIT 1",
    [code],
    async (err, results) => {
      if (err) return res.status(500).json({ error: err.message });
      if (!results || results.length === 0) {
        return res.status(404).json({ error: "Short URL not found" });
      }

      const { id: shortUrlId, target_url: targetUrl } = results[0];

      try {
        console.log('Found URL record:', results[0]);
        // Perform fraud validation
        const isValid = await validateUrlForFraud(targetUrl, userAgent, ipAddress);
        console.log('Validation result:', isValid);

        if (!isValid) {
          console.log('Fraud validation failed, sending 403');
          return res.status(403).json({ error: "This link has been flagged for suspicious activity" });
        }

        // Record the click/visit
        db.query(
          "INSERT INTO clicks (short_url_id, ip_address, user_agent, referrer) VALUES (?, ?, ?, ?)",
          [shortUrlId, ipAddress, userAgent, referrer],
          (err) => {
            if (err) {
              // Just log the error but still redirect the user
              console.error("Failed to record click:", err.message);
            }

            // Redirect to the target URL
            console.log('Redirecting to:', targetUrl);
            return res.redirect(targetUrl);
          }
        );
      } catch (error) {
        console.error("Error during link processing:", error);
        return res.status(500).json({ error: "Failed to process link" });
      }
    }
  );
};

// GET /links - Global analytics
const getGlobalStats = (req, res) => {
  // Parse and validate pagination parameters
  let page = parseInt(req.query.page) || 1;
  let limit = parseInt(req.query.limit) || 10;

  // Ensure valid pagination parameters
  if (page < 1) page = 1;
  if (limit < 1) limit = 10;
  if (limit > 100) limit = 100; // Set a maximum limit to prevent excessive data queries

  const offset = (page - 1) * limit;

  // Get total count for pagination metadata
  db.query("SELECT COUNT(*) as total FROM short_urls", [], (err, countResult) => {
    if (err) return res.status(500).json({ error: err.message });

    const totalLinks = countResult[0].total;
    const totalPages = Math.ceil(totalLinks / limit);

    // Get paginated links with click counts
    db.query(
      `SELECT
        s.id,
        s.code,
        s.target_url,
        s.created_at,
        COUNT(c.id) as total_clicks
      FROM short_urls s
      LEFT JOIN clicks c ON s.id = c.short_url_id
      GROUP BY s.id
      ORDER BY s.created_at DESC
      LIMIT ? OFFSET ?`,
      [limit, offset],
      (err, links) => {
        if (err) return res.status(500).json({ error: err.message });

        // Calculate earnings for each link (simplified formula)
        const linksWithEarnings = links.map(link => {
          // Simple earnings calculation: $0.001 per click
          const earnings = parseFloat((link.total_clicks * 0.001).toFixed(3));

          return {
            ...link,
            total_earnings: earnings
          };
        });

        // Get monthly breakdown for all links
        db.query(
          `SELECT
            s.id,
            s.code,
            DATE_FORMAT(c.clicked_at, '%Y-%m') as month,
            COUNT(*) as clicks_count
          FROM short_urls s
          LEFT JOIN clicks c ON s.id = c.short_url_id
          WHERE c.id IS NOT NULL
          GROUP BY s.id, DATE_FORMAT(c.clicked_at, '%Y-%m')
          ORDER BY s.id, month`,
          (err, monthlyData) => {
            if (err) return res.status(500).json({ error: err.message });

            // Process monthly breakdown
            const monthlyBreakdown = {};

            linksWithEarnings.forEach(link => {
              monthlyBreakdown[link.code] = [];
            });

            monthlyData.forEach(item => {
              if (monthlyBreakdown[item.code]) {
                monthlyBreakdown[item.code].push({
                  month: item.month,
                  clicks: item.clicks_count,
                  earnings: parseFloat((item.clicks_count * 0.001).toFixed(3))
                });
              }
            });

            // Format the final response
            const enrichedLinks = linksWithEarnings.map(link => {
              return {
                code: link.code,
                original_url: link.target_url,
                created_at: link.created_at,
                total_clicks: link.total_clicks,
                total_earnings: link.total_earnings,
                monthly_breakdown: monthlyBreakdown[link.code] || []
              };
            });

            return res.json({
              links: enrichedLinks,
              pagination: {
                total_links: totalLinks,
                total_pages: totalPages,
                current_page: page,
                links_per_page: limit
              }
            });
          }
        );
      }
    );
  });
};

module.exports = { createShortUrl, redirectToTarget, getGlobalStats };

