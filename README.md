<<<<<<< HEAD
# Podman Container Orchestration Dashboard

A modern, full-featured web-based dashboard for managing Podman containers, images, and networks. Built as a Linux capstone project demonstrating container orchestration and system administration skills.

![Dashboard](https://img.shields.io/badge/Status-Production%20Ready-brightgreen)
![License](https://img.shields.io/badge/License-MIT-blue)
![Node](https://img.shields.io/badge/Node-16%2B-green)
![React](https://img.shields.io/badge/React-18-blue)

## 🚀 Features

### Container Management
- **Real-time Monitoring**: Live updates of container status and resource usage
- **Lifecycle Control**: Start, stop, restart, and delete containers
- **Detailed Inspection**: View comprehensive container information
- **Status Tracking**: Visual indicators for running, stopped, and paused containers

### Image Management
- **Image Catalog**: View all available images with size and creation date
- **Image Operations**: Delete unused images to free up space
- **Size Analytics**: Track total storage usage across all images

### Network Configuration
- **Network Overview**: List all Podman networks
- **Network Details**: View network driver and configuration information

### System Information
- **Host Details**: Display system hostname, OS, kernel, and architecture
- **Podman Version**: Show Podman version and API information
- **Storage Stats**: Monitor container and image storage usage
- **Resource Metrics**: Track CPU, memory, and network I/O

### Modern UI/UX
- **Responsive Design**: Works seamlessly on desktop and mobile devices
- **Dark Theme**: Eye-friendly dark interface optimized for long sessions
- **Real-time Updates**: WebSocket integration for live data streaming
- **Intuitive Navigation**: Clean sidebar navigation with visual indicators

## 📋 Prerequisites

Before running this project, ensure you have the following installed:

- **Node.js** (v16 or higher)
- **npm** (v7 or higher)
- **Podman** (v3.0 or higher)
- **Linux Operating System** (Ubuntu, Fedora, RHEL, etc.)

### Installing Podman

#### Ubuntu/Debian
```bash
sudo apt update
sudo apt install -y podman
```

#### Fedora
```bash
sudo dnf install -y podman
```

#### RHEL/CentOS
```bash
sudo yum install -y podman
```

Verify installation:
```bash
podman --version
```

## 🛠️ Installation

### 1. Clone or Download the Project
```bash
cd podman-dashboard
```

### 2. Install Backend Dependencies
```bash
npm install
```

### 3. Install Frontend Dependencies
```bash
cd client
npm install
cd ..
```

## 🚀 Running the Application

### Development Mode (Recommended for Testing)

Run both backend and frontend with hot-reload:
```bash
npm run dev
```

Or run them separately:

**Terminal 1 - Backend Server:**
```bash
npm run server
```

**Terminal 2 - Frontend Development Server:**
```bash
npm run client
```

### Production Mode

Build the frontend:
```bash
npm run build
```

Start the production server:
```bash
NODE_ENV=production npm start
```

## 🌐 Accessing the Dashboard

Once running, access the dashboard at:
- **Development**: http://localhost:3000
- **Production**: http://localhost:5000

## 📁 Project Structure

```
podman-dashboard/
├── client/                 # React frontend application
│   ├── public/            # Static files
│   ├── src/
│   │   ├── components/    # React components
│   │   │   ├── Dashboard.js       # Main dashboard view
│   │   │   ├── Containers.js      # Container management
│   │   │   ├── Images.js          # Image management
│   │   │   ├── Networks.js        # Network management
│   │   │   └── SystemInfo.js      # System information
│   │   ├── App.js         # Main application component
│   │   ├── App.css        # Global styles
│   │   └── index.js       # Application entry point
│   └── package.json       # Frontend dependencies
├── server.js              # Express backend server
├── package.json           # Backend dependencies
└── README.md             # This file
```

## 🔧 Configuration

### Backend Configuration

The backend server can be configured using environment variables:

```bash
PORT=5000                  # Server port (default: 5000)
NODE_ENV=production        # Environment mode
```

### API Endpoints

The backend exposes the following REST API endpoints:

#### Containers
- `GET /api/containers` - List all containers
- `GET /api/containers/:id` - Get container details
- `POST /api/containers/:id/start` - Start a container
- `POST /api/containers/:id/stop` - Stop a container
- `POST /api/containers/:id/restart` - Restart a container
- `DELETE /api/containers/:id` - Delete a container

#### Images
- `GET /api/images` - List all images
- `DELETE /api/images/:id` - Delete an image

#### Networks
- `GET /api/networks` - List all networks

#### System
- `GET /api/system/info` - Get system information
- `GET /api/stats` - Get container resource statistics

## 🐳 Working with Podman

### Create Sample Containers

```bash
# Pull some images
podman pull docker.io/library/nginx:latest
podman pull docker.io/library/redis:alpine
podman pull docker.io/library/postgres:15

# Run containers
podman run -d --name my-nginx -p 8080:80 nginx:latest
podman run -d --name my-redis redis:alpine
podman run -d --name my-postgres -e POSTGRES_PASSWORD=secret postgres:15
```

### Create Custom Networks

```bash
# Create a custom network
podman network create my-app-network

# Run container on custom network
podman run -d --name app --network my-app-network nginx:latest
```

### View Container Logs

```bash
podman logs my-nginx
podman logs -f my-redis  # Follow logs
```

## 🎯 Use Cases

This dashboard is perfect for:

1. **Development Environments**: Manage local container development
2. **Learning**: Understand container orchestration concepts
3. **System Administration**: Monitor and control containers on Linux servers
4. **DevOps Training**: Practice container management workflows
5. **Capstone Projects**: Demonstrate Linux and containerization skills

## 🔒 Security Features

- **Helmet.js**: Security headers protection
- **Rate Limiting**: API request throttling
- **CORS**: Cross-Origin Resource Sharing configuration
- **Input Validation**: Sanitized API inputs
- **Error Handling**: Graceful error management

## 🐛 Troubleshooting

### Podman Command Not Found
```bash
# Verify Podman is installed
which podman
podman --version

# If not installed, install it (Ubuntu/Debian)
sudo apt install podman
```

### Permission Denied Errors
```bash
# Run Podman in rootless mode (recommended)
podman system migrate

# Or use sudo for privileged operations
sudo podman ps
```

### Port Already in Use
```bash
# Change the port in package.json or use environment variable
PORT=5001 npm start
```

### WebSocket Connection Issues
Ensure your firewall allows connections on the configured port:
```bash
sudo ufw allow 5000/tcp
```

## 📚 Technologies Used

### Backend
- **Node.js**: JavaScript runtime
- **Express.js**: Web application framework
- **WebSocket (ws)**: Real-time communication
- **Helmet**: Security middleware
- **CORS**: Cross-origin resource sharing

### Frontend
- **React**: UI library
- **React Router**: Client-side routing
- **Axios**: HTTP client
- **CSS3**: Modern styling with gradients and animations

### Container Platform
- **Podman**: Container management engine

## 🎓 Educational Value

This project demonstrates proficiency in:

- **Linux System Administration**: Working with containers on Linux
- **Container Orchestration**: Managing container lifecycles
- **Full-Stack Development**: Building complete web applications
- **REST API Design**: Creating RESTful endpoints
- **Real-time Communication**: WebSocket implementation
- **Modern UI/UX**: Responsive and accessible interfaces
- **Security Best Practices**: Implementing security measures

## 📝 Future Enhancements

Potential features for future versions:

- [ ] Container creation from UI
- [ ] Image pull functionality
- [ ] Volume management
- [ ] Pod management (Podman pods)
- [ ] Container logs viewer
- [ ] Terminal/exec into containers
- [ ] Compose file support
- [ ] User authentication
- [ ] Multi-host support
- [ ] Metrics visualization with charts
- [ ] Export/import configurations
- [ ] Container health checks
- [ ] Automated backups

## 🤝 Contributing

This is a capstone project, but suggestions and improvements are welcome!

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 👨‍💻 Author

**Student Capstone Project**
- Subject: Linux System Administration
- Institution: [Your Institution Name]
- Year: 2025

## 🙏 Acknowledgments

- Podman team for the excellent container engine
- React community for the amazing UI library
- Open source community for inspiration and tools

## 📞 Support

For issues and questions:
1. Check the troubleshooting section
2. Review Podman documentation: https://docs.podman.io
3. Check React documentation: https://react.dev

---

**Note**: This dashboard requires Podman to be installed and running on your system. It communicates with Podman through CLI commands, so ensure proper permissions are configured.

**Happy Container Orchestration! 🐳**
=======
# os-container
>>>>>>> 27ed4e9f9bc81ba1504325060105e863d6944746
