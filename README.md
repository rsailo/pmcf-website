# PMCF Website

PMCF Website is a Node.js and Express application for Pune Mizo Christian Fellowship. It serves the public website from the `client/` folder and exposes admin and member APIs from the `server/` folder.

## Stack

- Node.js
- Express
- MongoDB Atlas with Mongoose
- Cloudinary for media uploads
- Static HTML, CSS, and JavaScript frontend

## Project Structure

```text
client/   Public site and admin HTML/CSS/JS
server/   Express API, models, routes, seed scripts
```

## Requirements

- Node.js 18 or newer
- npm
- MongoDB Atlas database
- Cloudinary account

## Local Setup

Install server dependencies:

```bash
cd server
npm install
```

Create `server/.env`:

```env
PORT=5000
MONGO_URI=your_mongodb_atlas_connection_string
JWT_SECRET=your_jwt_secret
CLOUDINARY_NAME=your_cloudinary_name
CLOUDINARY_KEY=your_cloudinary_key
CLOUDINARY_SECRET=your_cloudinary_secret
```

Start the app:

```bash
cd server
node server.js
```

For development with auto-restart:

```bash
cd server
npx nodemon server.js
```

Open the app in a browser:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/health
```

## Super Admin Seed

To create the initial super admin user:

```bash
cd server
node seed/superAdmin.seed.js
```

Default seeded login:

- Phone: `7000000000`
- Password: `Admin@123`

Change that password after first login.

## Deployment On AWS Lightsail

Use a Linux/Unix instance with the Node.js blueprint.

Clone the repo on the server:

```bash
git clone git@github.com:rsailo/pmcf-website.git
cd pmcf-website/server
npm install
```

Create `server/.env` on the instance with the same variables shown above.

Run the application:

```bash
cd ~/pmcf-website/server
node server.js
```

Recommended production process manager:

```bash
sudo npm install -g pm2
cd ~/pmcf-website/server
pm2 start server.js --name pmcf-website
pm2 save
pm2 startup
```

Open the Lightsail firewall for port `5000`, then access:

```text
http://YOUR_LIGHTSAIL_PUBLIC_IP:5000
```

## Deployment Update Flow

When you make changes locally:

```bash
git add -A
git commit -m "Your commit message"
git push origin main
```

Then on the server:

```bash
cd ~/pmcf-website
git pull origin main
cd server
npm install
pm2 restart pmcf-website
```

## Notes

- The frontend is served directly by Express from `client/`.
- Main API prefixes are `/api/auth`, `/api/admin`, `/api/member`, `/api/calendar`, and `/api/health`.
- File uploads depend on valid Cloudinary credentials.
- This repo currently contains a fallback MongoDB connection string in `server/config/db.js`. Move all secrets to environment variables only before long-term production use.