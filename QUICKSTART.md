# Quick Start Guide - Podman Dashboard

Get up and running with the Podman Dashboard in 5 minutes!

## Prerequisites Check

```bash
# Check if Node.js is installed
node --version  # Need v16+

# Check if Podman is installed
podman --version  # Need v3.0+
```

If either is missing, see [INSTALLATION.md](INSTALLATION.md) for detailed setup instructions.

## Quick Installation

```bash
# 1. Navigate to project directory
cd podman-dashboard

# 2. Install dependencies
npm install
cd client && npm install && cd ..

# 3. Start the application
npm run dev
```

## Access the Dashboard

Open your browser and go to:
**http://localhost:3000**

## Create Sample Containers

To see the dashboard in action, create some test containers:

```bash
# Pull and run Nginx
podman run -d --name demo-nginx -p 8080:80 nginx:latest

# Pull and run Redis
podman run -d --name demo-redis redis:alpine

# Pull and run PostgreSQL
podman run -d --name demo-postgres -e POSTGRES_PASSWORD=secret postgres:15
```

Refresh the dashboard to see your containers!

## Basic Operations

### From the Dashboard UI:

1. **View Containers**: Click "Containers" in the sidebar
2. **Start/Stop**: Use the action buttons next to each container
3. **View Details**: Click the info (ℹ️) button
4. **Delete**: Click the trash (🗑️) button

### From the Command Line:

```bash
# List containers
podman ps -a

# Stop a container
podman stop demo-nginx

# Start a container
podman start demo-nginx

# Remove a container
podman rm -f demo-nginx
```

## Explore Features

- **📊 Dashboard**: Overview of all containers and resources
- **📦 Containers**: Manage container lifecycle
- **💿 Images**: View and delete images
- **🌐 Networks**: Inspect network configuration
- **⚙️ System Info**: View Podman and host information

## Stopping the Application

Press `Ctrl+C` in the terminal where the application is running.

## Next Steps

- Read the full [README.md](README.md) for detailed features
- Check [INSTALLATION.md](INSTALLATION.md) for production setup
- Experiment with different container configurations

## Common Commands Reference

```bash
# Pull an image
podman pull docker.io/library/nginx:latest

# Run a container
podman run -d --name myapp -p 8080:80 nginx:latest

# View logs
podman logs myapp

# Execute command in container
podman exec -it myapp /bin/bash

# Create a network
podman network create mynetwork

# Run container on custom network
podman run -d --name app --network mynetwork nginx:latest
```

## Troubleshooting

**Dashboard shows no containers?**
- Make sure Podman is installed: `podman --version`
- Create a test container: `podman run -d nginx:latest`
- Refresh the dashboard

**Can't access the dashboard?**
- Check if the server is running
- Verify the URL: http://localhost:3000
- Check firewall settings

**Permission errors with Podman?**
```bash
podman system migrate
```

---

**You're all set! Happy containerizing! 🚀**
