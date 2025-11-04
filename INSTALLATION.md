# Installation Guide - Podman Dashboard

Complete step-by-step installation guide for the Podman Container Orchestration Dashboard.

## Table of Contents
1. [System Requirements](#system-requirements)
2. [Installing Prerequisites](#installing-prerequisites)
3. [Project Setup](#project-setup)
4. [Configuration](#configuration)
5. [Running the Application](#running-the-application)
6. [Verification](#verification)

## System Requirements

### Minimum Requirements
- **OS**: Linux (Ubuntu 20.04+, Fedora 35+, RHEL 8+, or similar)
- **CPU**: 2 cores
- **RAM**: 2 GB
- **Disk**: 5 GB free space
- **Network**: Internet connection for package installation

### Recommended Requirements
- **OS**: Ubuntu 22.04 LTS or Fedora 38+
- **CPU**: 4 cores
- **RAM**: 4 GB
- **Disk**: 10 GB free space

## Installing Prerequisites

### Step 1: Install Node.js and npm

#### Ubuntu/Debian
```bash
# Update package list
sudo apt update

# Install Node.js and npm
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node --version  # Should show v18.x.x or higher
npm --version   # Should show v9.x.x or higher
```

#### Fedora
```bash
# Install Node.js and npm
sudo dnf install -y nodejs npm

# Verify installation
node --version
npm --version
```

#### Alternative: Using NVM (Node Version Manager)
```bash
# Install NVM
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash

# Reload shell configuration
source ~/.bashrc

# Install Node.js LTS
nvm install --lts
nvm use --lts

# Verify installation
node --version
npm --version
```

### Step 2: Install Podman

#### Ubuntu 20.04+
```bash
# Update package list
sudo apt update

# Install Podman
sudo apt install -y podman

# Verify installation
podman --version
```

#### Ubuntu 18.04 (requires additional repository)
```bash
# Add Podman repository
. /etc/os-release
echo "deb https://download.opensuse.org/repositories/devel:/kubic:/libcontainers:/stable/xUbuntu_${VERSION_ID}/ /" | sudo tee /etc/apt/sources.list.d/devel:kubic:libcontainers:stable.list
curl -L "https://download.opensuse.org/repositories/devel:/kubic:/libcontainers:/stable/xUbuntu_${VERSION_ID}/Release.key" | sudo apt-key add -

# Install Podman
sudo apt update
sudo apt install -y podman
```

#### Fedora
```bash
# Install Podman (usually pre-installed)
sudo dnf install -y podman

# Verify installation
podman --version
```

#### RHEL/CentOS 8+
```bash
# Install Podman
sudo yum install -y podman

# Verify installation
podman --version
```

### Step 3: Configure Podman (Rootless Mode)

Podman can run in rootless mode (recommended for security):

```bash
# Initialize rootless Podman
podman system migrate

# Test rootless operation
podman run hello-world

# If you encounter permission issues, configure subuid/subgid
sudo usermod --add-subuids 100000-165535 --add-subgids 100000-165535 $USER
podman system migrate
```

## Project Setup

### Step 1: Navigate to Project Directory

```bash
cd /path/to/podman-dashboard
```

### Step 2: Install Backend Dependencies

```bash
# Install Node.js packages for backend
npm install

# This will install:
# - express (web framework)
# - cors (cross-origin resource sharing)
# - ws (WebSocket support)
# - helmet (security headers)
# - express-rate-limit (API rate limiting)
# - nodemon (development auto-reload)
# - concurrently (run multiple commands)
```

### Step 3: Install Frontend Dependencies

```bash
# Navigate to client directory
cd client

# Install React and dependencies
npm install

# This will install:
# - react (UI library)
# - react-dom (React DOM renderer)
# - react-router-dom (routing)
# - axios (HTTP client)
# - react-scripts (build tools)

# Return to project root
cd ..
```

### Alternative: Install All Dependencies at Once

```bash
# From project root
npm run install-all
```

## Configuration

### Backend Configuration

Create a `.env` file in the project root (optional):

```bash
# .env file
PORT=5000
NODE_ENV=development
```

### Firewall Configuration

If you have a firewall enabled, allow the application port:

```bash
# UFW (Ubuntu)
sudo ufw allow 5000/tcp
sudo ufw allow 3000/tcp  # For development mode

# Firewalld (Fedora/RHEL)
sudo firewall-cmd --permanent --add-port=5000/tcp
sudo firewall-cmd --permanent --add-port=3000/tcp
sudo firewall-cmd --reload
```

### SELinux Configuration (RHEL/Fedora)

If SELinux is enabled:

```bash
# Check SELinux status
sestatus

# If enforcing, allow Node.js to bind to ports
sudo semanage port -a -t http_port_t -p tcp 5000
sudo semanage port -a -t http_port_t -p tcp 3000
```

## Running the Application

### Development Mode (Recommended for Testing)

```bash
# From project root
npm run dev
```

This will start:
- Backend server on http://localhost:5000
- Frontend development server on http://localhost:3000

### Production Mode

```bash
# Build the frontend
cd client
npm run build
cd ..

# Start production server
NODE_ENV=production npm start
```

Access the application at http://localhost:5000

### Running as a Background Service

Create a systemd service file:

```bash
sudo nano /etc/systemd/system/podman-dashboard.service
```

Add the following content:

```ini
[Unit]
Description=Podman Dashboard
After=network.target

[Service]
Type=simple
User=your-username
WorkingDirectory=/path/to/podman-dashboard
Environment="NODE_ENV=production"
Environment="PORT=5000"
ExecStart=/usr/bin/npm start
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Enable and start the service:

```bash
# Reload systemd
sudo systemctl daemon-reload

# Enable service to start on boot
sudo systemctl enable podman-dashboard

# Start the service
sudo systemctl start podman-dashboard

# Check status
sudo systemctl status podman-dashboard

# View logs
sudo journalctl -u podman-dashboard -f
```

## Verification

### Step 1: Verify Backend is Running

```bash
# Check if server is listening
curl http://localhost:5000/api/containers

# Should return JSON with container list
```

### Step 2: Verify Frontend Access

Open a web browser and navigate to:
- Development: http://localhost:3000
- Production: http://localhost:5000

You should see the Podman Dashboard interface.

### Step 3: Test Container Operations

```bash
# Create a test container
podman run -d --name test-nginx nginx:latest

# Refresh the dashboard - you should see the new container
# Try starting, stopping, and restarting the container from the UI
```

### Step 4: Check WebSocket Connection

Open browser developer console (F12) and check for WebSocket connection:
```
WebSocket connection to 'ws://localhost:5000' succeeded
```

## Troubleshooting

### Issue: "podman: command not found"

**Solution**: Podman is not installed or not in PATH
```bash
# Verify installation
which podman

# If not found, install Podman (see Step 2 above)
```

### Issue: "Permission denied" when running Podman

**Solution**: Configure rootless Podman
```bash
podman system migrate
sudo usermod --add-subuids 100000-165535 --add-subgids 100000-165535 $USER
```

### Issue: "Port 5000 already in use"

**Solution**: Change the port
```bash
PORT=5001 npm start
```

### Issue: Frontend cannot connect to backend

**Solution**: Check CORS and proxy settings
```bash
# Verify backend is running
curl http://localhost:5000/api/containers

# Check client/package.json has correct proxy
"proxy": "http://localhost:5000"
```

### Issue: npm install fails

**Solution**: Clear npm cache and retry
```bash
npm cache clean --force
rm -rf node_modules package-lock.json
npm install
```

## Next Steps

After successful installation:

1. Read the [README.md](README.md) for feature overview
2. Create sample containers to test the dashboard
3. Explore all features (containers, images, networks, system info)
4. Configure the dashboard for your specific needs

## Support

For additional help:
- Podman Documentation: https://docs.podman.io
- Node.js Documentation: https://nodejs.org/docs
- React Documentation: https://react.dev

---

**Installation complete! Enjoy using the Podman Dashboard! 🎉**
