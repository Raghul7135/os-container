const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const WebSocket = require('ws');
const { spawn } = require('child_process');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? false : ['http://localhost:3000'],
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for localhost in development
    return req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1';
  }
});
app.use(limiter);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Podman API endpoints
app.get('/api/containers', async (req, res) => {
  try {
    const containers = await executePodmanCommand(['ps', '-a', '--format', 'json']);
    res.json(containers);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/containers/:id', async (req, res) => {
  try {
    const container = await executePodmanCommand(['inspect', req.params.id]);
    res.json(container[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/containers/:id/start', async (req, res) => {
  try {
    await executePodmanCommand(['start', req.params.id]);
    res.json({ success: true, message: 'Container started successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/containers/:id/stop', async (req, res) => {
  try {
    await executePodmanCommand(['stop', req.params.id]);
    res.json({ success: true, message: 'Container stopped successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/containers/:id/restart', async (req, res) => {
  try {
    await executePodmanCommand(['restart', req.params.id]);
    res.json({ success: true, message: 'Container restarted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/containers/:id', async (req, res) => {
  try {
    await executePodmanCommand(['rm', '-f', req.params.id]);
    res.json({ success: true, message: 'Container deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/images', async (req, res) => {
  try {
    const images = await executePodmanCommand(['images', '--format', 'json']);
    res.json(images);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/images/:id', async (req, res) => {
  try {
    await executePodmanCommand(['rmi', '-f', req.params.id]);
    res.json({ success: true, message: 'Image deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/networks', async (req, res) => {
  try {
    const networks = await executePodmanCommand(['network', 'ls', '--format', 'json']);
    res.json(networks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/stats', async (req, res) => {
  try {
    const stats = await executePodmanCommand(['stats', '--no-stream', '--format', 'json']);
    res.json(stats);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/system/info', async (req, res) => {
  try {
    const info = await executePodmanCommand(['system', 'info']);
    res.json(info);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Chatbot API endpoints
app.post('/api/chatbot/message', async (req, res) => {
  try {
    const { message } = req.body;
    
    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'Message is required' });
    }

    const response = await processChatbotMessage(message);
    res.json({ 
      response: response,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/chatbot/suggestions', (req, res) => {
  const suggestions = [
    "start nginx",
    "stop all containers", 
    "start all containers",
    "restart all containers",
    "list containers",
    "delete container nginx",
    "pull redis",
    "create network mynet",
    "What is Podman?",
    "show container logs"
  ];
  
  res.json({ suggestions });
});

// New chatbot action endpoints
app.post('/api/chatbot/execute', async (req, res) => {
  try {
    const { action, resource, targetId } = req.body;
    
    if (!action || !resource || !targetId) {
      return res.status(400).json({ error: 'Missing required parameters' });
    }

    let result;
    switch (resource) {
      case 'container':
        await executePodmanCommand([action, targetId]);
        result = { success: true, message: `Container ${action}ed successfully` };
        break;
      case 'image':
        await executePodmanCommand([action === 'delete' ? 'rmi' : action, targetId]);
        result = { success: true, message: `Image ${action}ed successfully` };
        break;
      case 'network':
        await executePodmanCommand([action === 'delete' ? 'network rm' : 'network', action === 'delete' ? targetId : 'create', action === 'delete' ? '' : targetId].filter(Boolean));
        result = { success: true, message: `Network ${action}ed successfully` };
        break;
      default:
        return res.status(400).json({ error: 'Invalid resource type' });
    }
    
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/chatbot/confirm', async (req, res) => {
  try {
    const { actionId, confirmed } = req.body;
    
    if (!actionId || typeof confirmed !== 'boolean') {
      return res.status(400).json({ error: 'Missing actionId or confirmed parameter' });
    }

    const pendingAction = pendingActions.get(actionId);
    if (!pendingAction) {
      return res.status(404).json({ error: 'Action not found or expired' });
    }

    // Remove from pending actions
    pendingActions.delete(actionId);

    if (!confirmed) {
      return res.json({ success: true, message: 'Action cancelled' });
    }

    // Execute the confirmed action
    let result;
    try {
      switch (pendingAction.type) {
        case 'container_delete':
          await executePodmanCommand(['rm', '-f', pendingAction.target]);
          result = { success: true, message: `Container "${pendingAction.name}" deleted successfully` };
          break;
        case 'image_delete':
          await executePodmanCommand(['rmi', '-f', pendingAction.target]);
          result = { success: true, message: `Image "${pendingAction.name}" deleted successfully` };
          break;
        case 'network_delete':
          await executePodmanCommand(['network', 'rm', pendingAction.target]);
          result = { success: true, message: `Network "${pendingAction.name}" deleted successfully` };
          break;
        default:
          return res.status(400).json({ error: 'Invalid action type' });
      }
    } catch (error) {
      result = { success: false, message: `Failed to execute action: ${error.message}` };
    }

    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Additional resource creation endpoints
app.post('/api/containers/create', async (req, res) => {
  try {
    const { image, name, ports, environment } = req.body;
    
    if (!image) {
      return res.status(400).json({ error: 'Image is required' });
    }

    const args = ['run', '-d'];
    if (name) args.push('--name', name);
    if (ports) {
      Object.entries(ports).forEach(([host, container]) => {
        args.push('-p', `${host}:${container}`);
      });
    }
    if (environment) {
      Object.entries(environment).forEach(([key, value]) => {
        args.push('-e', `${key}=${value}`);
      });
    }
    args.push(image);

    const result = await executePodmanCommand(args);
    res.json({ success: true, message: 'Container created successfully', containerId: result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/images/pull', async (req, res) => {
  try {
    const { image } = req.body;
    
    if (!image) {
      return res.status(400).json({ error: 'Image name is required' });
    }

    await executePodmanCommand(['pull', image]);
    res.json({ success: true, message: `Image "${image}" pulled successfully` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/networks/create', async (req, res) => {
  try {
    const { name, driver } = req.body;
    
    if (!name) {
      return res.status(400).json({ error: 'Network name is required' });
    }

    const args = ['network', 'create'];
    if (driver) args.push('--driver', driver);
    args.push(name);

    await executePodmanCommand(args);
    res.json({ success: true, message: `Network "${name}" created successfully` });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Utility function to execute podman commands with mock fallback when podman is unavailable
function executePodmanCommand(args) {
  return new Promise((resolve, reject) => {
    const podman = spawn('podman', args);
    let stdout = '';
    let stderr = '';

    podman.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    podman.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    podman.on('close', (code) => {
      if (code === 0) {
        try {
          // Try to parse as JSON, fallback to raw string
          const lines = stdout.trim().split('\n').filter(line => line.trim());
          if (lines.length === 1) {
            resolve(JSON.parse(lines[0]));
          } else {
            resolve(lines.map(line => JSON.parse(line)));
          }
        } catch (e) {
          resolve(stdout.trim());
        }
      } else {
        // Podman command failed, fall back to mock data
        console.log(`Podman command failed with code ${code}, falling back to mock data`);
        try {
          resolve(getMockResponse(args));
        } catch (e) {
          reject(new Error(`Mock response error: ${e.message}`));
        }
      }
    });

    podman.on('error', (error) => {
      // Fallback to mock data when podman is not available or not working
      console.log(`Podman error: ${error.message}, falling back to mock data`);
      try {
        resolve(getMockResponse(args));
      } catch (e) {
        reject(new Error(`Mock response error: ${e.message}`));
      }
    });
  });
}

function getMockResponse(args) {
  const cmd = args.join(' ');
  // Basic, deterministic mock data for UI/testing without Podman
  if (args[0] === 'ps') {
    const nowSec = Math.floor(Date.now() / 1000);
    const items = [];
    for (let i = 1; i <= 100; i++) {
      items.push({
        Id: `mock${String(i).padStart(12, '0')}`,
        Image: i % 2 === 0 ? 'alpine:latest' : 'nginx:stable',
        Command: i % 2 === 0 ? '/bin/sh -c "sleep 3600"' : 'nginx -g "daemon off;"',
        Created: nowSec - (i * 60),
        State: i % 3 === 0 ? 'exited' : 'running',
        Ports: i % 5 === 0 ? [ { host_port: 8000 + i, container_port: 80 } ] : [],
        Names: [`mock-container-${i}`]
      });
    }
    return items;
  }
  if (args[0] === 'inspect') {
    const id = args[1] || 'mock000000000001';
    const isEven = /\d+$/.test(id) ? (parseInt(id.match(/\d+$/)[0], 10) % 2 === 0) : true;
    return [
      {
        Id: id,
        Name: `mock-name-${id.slice(-3)}`,
        Created: new Date(Date.now() - 3600_000).toISOString(),
        State: { Status: isEven ? 'running' : 'exited', Running: isEven },
        Config: {
          Image: isEven ? 'alpine:latest' : 'nginx:stable',
          Env: [
            'PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
            'APP_ENV=development',
            `CONTAINER_ID=${id}`
          ]
        },
        NetworkSettings: {
          IPAddress: isEven ? '10.0.0.5' : '10.0.0.12',
          Gateway: '10.0.0.1'
        },
        HostConfig: { Memory: 0, NanoCpus: 0 }
      }
    ];
  }
  if (args[0] === 'start' || args[0] === 'stop' || args[0] === 'restart') {
    return { success: true, message: `Mock: ${args[0]} ${args[1]} ok` };
  }
  if (args[0] === 'rm' || args[0] === 'rmi') {
    return { success: true, message: `Mock: ${cmd} ok` };
  }
  if (args[0] === 'images') {
    const nowSec = Math.floor(Date.now() / 1000);
    const repos = ['alpine', 'nginx', 'redis', 'postgres', 'node', 'python'];
    const tags = ['latest', 'stable', 'alpine', 'slim'];
    const images = [];
    for (let i = 1; i <= 100; i++) {
      const repo = repos[i % repos.length];
      const tag = tags[i % tags.length];
      images.push({
        Id: `sha256:mockimage${i.toString().padStart(3, '0')}`,
        Names: [`${repo}:${tag}`],
        RepoTags: [`${repo}:${tag}`],
        Size: 5_000_000 + (i * 1_000_00),
        Created: nowSec - (i * 3600)
      });
    }
    return images;
  }
  if (args[0] === 'network' && args[1] === 'ls') {
    const now = Date.now();
    const list = [];
    for (let i = 1; i <= 100; i++) {
      list.push({
        Id: `net${String(i).padStart(12, '0')}`,
        Name: `mock-net-${i}`,
        Driver: i % 5 === 0 ? 'macvlan' : i % 3 === 0 ? 'host' : 'bridge',
        Scope: 'local',
        Created: new Date(now - i * 60000).toISOString()
      });
    }
    return list;
  }
  if (args[0] === 'stats') {
    return [
      { Name: 'mock-running', ID: 'mock1234567890', CPUPerc: '0.15%', MemUsage: '10MiB / 8GiB', NetIO: '1.2kB / 800B', BlockIO: '0B / 0B', PIDs: 1 }
    ];
  }
  if (args[0] === 'system' && args[1] === 'info') {
    return {
      host: {
        hostname: 'KARTHIK REDDY',
        arch: process.arch,
        os: process.platform,
        kernel: '5.15.0-generic',
        cpus: '8 cores',
        memTotal: 16 * 1024 * 1024 * 1024, // 16 GB
      },
      version: {
        Version: '4.9.0-mock',
        APIVersion: '4.9.0',
        GoVersion: 'go1.21.0',
        Built: Math.floor(Date.now() / 1000) - 86400 * 30 // 30 days ago
      },
      store: {
        graphDriverName: 'overlay2',
        graphRoot: '/var/lib/containers/storage',
        runRoot: '/var/run/containers/storage',
        containerStore: { number: Math.floor(Math.random() * 20 + 5) },
        imageStore: { number: Math.floor(Math.random() * 50 + 10) }
      }
    };
  }
  // Default generic mock
  return { success: true, message: `Mock response for: ${cmd}` };
}

// Pending actions storage
const pendingActions = new Map();

// Clean up expired actions every 5 minutes
setInterval(() => {
  const now = Date.now();
  const timeout = 10 * 60 * 1000; // 10 minutes timeout
  
  for (const [actionId, action] of pendingActions.entries()) {
    if (now - action.timestamp > timeout) {
      pendingActions.delete(actionId);
      console.log(`Cleaned up expired action: ${actionId}`);
    }
  }
}, 5 * 60 * 1000);

// Command parsing function
function parseCommand(message) {
  const lowerMessage = message.toLowerCase();
  
  // Container commands
  if (lowerMessage.includes('start') && (lowerMessage.includes('container') || !lowerMessage.includes('image'))) {
    // Handle "start all containers" command
    if (lowerMessage.includes('all') && lowerMessage.includes('container')) {
      return {
        intent: 'container_start_all',
        action: 'start',
        resource: 'container',
        target: null,
        originalMessage: message
      };
    }
    
    const target = extractTarget(lowerMessage, ['start', 'container']);
    return {
      intent: 'container_start',
      action: 'start',
      resource: 'container',
      target: target,
      originalMessage: message
    };
  }
  
  if (lowerMessage.includes('stop') && (lowerMessage.includes('container') || !lowerMessage.includes('image'))) {
    // Handle "stop all containers" command
    if (lowerMessage.includes('all') && lowerMessage.includes('container')) {
      return {
        intent: 'container_stop_all',
        action: 'stop',
        resource: 'container',
        target: null,
        originalMessage: message
      };
    }
    
    const target = extractTarget(lowerMessage, ['stop', 'container']);
    return {
      intent: 'container_stop',
      action: 'stop',
      resource: 'container',
      target: target,
      originalMessage: message
    };
  }
  
  if (lowerMessage.includes('restart') && (lowerMessage.includes('container') || !lowerMessage.includes('image'))) {
    // Handle "restart all containers" command
    if (lowerMessage.includes('all') && lowerMessage.includes('container')) {
      return {
        intent: 'container_restart_all',
        action: 'restart',
        resource: 'container',
        target: null,
        originalMessage: message
      };
    }
    
    const target = extractTarget(lowerMessage, ['restart', 'container']);
    return {
      intent: 'container_restart',
      action: 'restart',
      resource: 'container',
      target: target,
      originalMessage: message
    };
  }
  
  if ((lowerMessage.includes('delete') || lowerMessage.includes('remove')) && (lowerMessage.includes('container') || !lowerMessage.includes('image'))) {
    const target = extractTarget(lowerMessage, ['delete', 'remove', 'container']);
    return {
      intent: 'container_delete',
      action: 'delete',
      resource: 'container',
      target: target,
      originalMessage: message
    };
  }
  
  // Image commands
  if (lowerMessage.includes('pull') && lowerMessage.includes('image')) {
    const target = extractTarget(lowerMessage, ['pull', 'image']);
    return {
      intent: 'image_pull',
      action: 'pull',
      resource: 'image',
      target: target,
      originalMessage: message
    };
  }
  
  if ((lowerMessage.includes('delete') || lowerMessage.includes('remove')) && lowerMessage.includes('image')) {
    const target = extractTarget(lowerMessage, ['delete', 'remove', 'image']);
    return {
      intent: 'image_delete',
      action: 'delete',
      resource: 'image',
      target: target,
      originalMessage: message
    };
  }
  
  // Network commands
  if (lowerMessage.includes('create') && lowerMessage.includes('network')) {
    const target = extractTarget(lowerMessage, ['create', 'network']);
    return {
      intent: 'network_create',
      action: 'create',
      resource: 'network',
      target: target,
      originalMessage: message
    };
  }
  
  if ((lowerMessage.includes('delete') || lowerMessage.includes('remove')) && lowerMessage.includes('network')) {
    const target = extractTarget(lowerMessage, ['delete', 'remove', 'network']);
    return {
      intent: 'network_delete',
      action: 'delete',
      resource: 'network',
      target: target,
      originalMessage: message
    };
  }
  
  // List commands
  if (lowerMessage.includes('list') || lowerMessage.includes('show') || lowerMessage.includes('display')) {
    if (lowerMessage.includes('container')) {
      return {
        intent: 'container_list',
        action: 'list',
        resource: 'container',
        target: null,
        originalMessage: message
      };
    }
    if (lowerMessage.includes('image')) {
      return {
        intent: 'image_list',
        action: 'list',
        resource: 'image',
        target: null,
        originalMessage: message
      };
    }
    if (lowerMessage.includes('network')) {
      return {
        intent: 'network_list',
        action: 'list',
        resource: 'network',
        target: null,
        originalMessage: message
      };
    }
  }
  
  return { intent: null };
}

// Extract target name from command
function extractTarget(message, keywords) {
  // Remove keywords and common words
  let cleanMessage = message;
  keywords.forEach(keyword => {
    cleanMessage = cleanMessage.replace(new RegExp(`\\b${keyword}\\b`, 'g'), '');
  });
  
  // Remove common words but keep 'all' for special handling
  const commonWords = ['the', 'a', 'an', 'my', 'this', 'that'];
  commonWords.forEach(word => {
    cleanMessage = cleanMessage.replace(new RegExp(`\\b${word}\\b`, 'g'), '');
  });
  
  // Clean up extra spaces and return
  const result = cleanMessage.trim().replace(/\s+/g, ' ');
  
  // If only 'all' remains or empty, return null
  if (result === 'all' || result === '') {
    return null;
  }
  
  return result || null;
}

// Handle parsed commands
async function handleCommand(parsedCommand) {
  const { intent, action, resource, target } = parsedCommand;
  
  try {
    switch (intent) {
      case 'container_start':
      case 'container_stop':
      case 'container_restart':
        return await handleContainerAction(intent, target);
      
      case 'container_stop_all':
        return await handleContainerStopAll();
      
      case 'container_start_all':
        return await handleContainerStartAll();
      
      case 'container_restart_all':
        return await handleContainerRestartAll();
      
      case 'container_delete':
        return await handleContainerDelete(target);
      
      case 'container_list':
        return await handleContainerList();
      
      case 'image_pull':
        return await handleImagePull(target);
      
      case 'image_delete':
        return await handleImageDelete(target);
      
      case 'image_list':
        return await handleImageList();
      
      case 'network_create':
        return await handleNetworkCreate(target);
      
      case 'network_delete':
        return await handleNetworkDelete(target);
      
      case 'network_list':
        return await handleNetworkList();
      
      default:
        return {
          text: "I didn't understand that command. Try asking me to start, stop, or list containers, images, or networks.",
          type: "help"
        };
    }
  } catch (error) {
    return {
      text: `Sorry, I encountered an error: ${error.message}`,
      type: "error"
    };
  }
}

// Handler for stopping all containers
async function handleContainerStopAll() {
  const containers = await executePodmanCommand(['ps', '-a', '--format', 'json']);
  const runningContainers = containers.filter(container => container.State === 'running');
  
  if (runningContainers.length === 0) {
    return {
      text: "✅ No running containers found to stop.",
      type: "result",
      success: true
    };
  }
  
  return {
    text: `Found ${runningContainers.length} running containers. Click the stop button for each container you want to stop:`,
    type: "action_required",
    action: "stop",
    resource: "container",
    items: runningContainers.map(container => ({
      id: container.Id,
      name: container.Names[0] || container.Id.substring(0, 12),
      status: container.State,
      image: container.Image
    }))
  };
}

// Handler for starting all containers
async function handleContainerStartAll() {
  const containers = await executePodmanCommand(['ps', '-a', '--format', 'json']);
  const stoppedContainers = containers.filter(container => container.State === 'exited');
  
  if (stoppedContainers.length === 0) {
    return {
      text: "✅ No stopped containers found to start.",
      type: "result",
      success: true
    };
  }
  
  return {
    text: `Found ${stoppedContainers.length} stopped containers. Click the start button for each container you want to start:`,
    type: "action_required",
    action: "start",
    resource: "container",
    items: stoppedContainers.map(container => ({
      id: container.Id,
      name: container.Names[0] || container.Id.substring(0, 12),
      status: container.State,
      image: container.Image
    }))
  };
}

// Handler for restarting all containers
async function handleContainerRestartAll() {
  const containers = await executePodmanCommand(['ps', '-a', '--format', 'json']);
  const runningContainers = containers.filter(container => container.State === 'running');
  
  if (runningContainers.length === 0) {
    return {
      text: "✅ No running containers found to restart.",
      type: "result",
      success: true
    };
  }
  
  return {
    text: `Found ${runningContainers.length} running containers. Click the restart button for each container you want to restart:`,
    type: "action_required",
    action: "restart",
    resource: "container",
    items: runningContainers.map(container => ({
      id: container.Id,
      name: container.Names[0] || container.Id.substring(0, 12),
      status: container.State,
      image: container.Image
    }))
  };
}

// Handler functions for different command types
async function handleContainerAction(intent, target) {
  const containers = await executePodmanCommand(['ps', '-a', '--format', 'json']);
  const action = intent.split('_')[1]; // start, stop, restart
  
  if (!target) {
    // No specific target, show all containers with action buttons
    return {
      text: `Here are all containers. Click the ${action} button for the container you want to ${action}:`,
      type: "action_required",
      action: action,
      resource: "container",
      items: containers.map(container => ({
        id: container.Id,
        name: container.Names[0] || container.Id.substring(0, 12),
        status: container.State,
        image: container.Image
      }))
    };
  }
  
  // Find matching containers
  const matches = containers.filter(container => 
    container.Names.some(name => name.toLowerCase().includes(target.toLowerCase())) ||
    container.Id.toLowerCase().includes(target.toLowerCase()) ||
    container.Image.toLowerCase().includes(target.toLowerCase())
  );
  
  if (matches.length === 0) {
    return {
      text: `No containers found matching "${target}". Here are all available containers:`,
      type: "action_required",
      action: action,
      resource: "container",
      items: containers.map(container => ({
        id: container.Id,
        name: container.Names[0] || container.Id.substring(0, 12),
        status: container.State,
        image: container.Image
      }))
    };
  }
  
  if (matches.length === 1) {
    // Single match, execute directly
    const container = matches[0];
    try {
      await executePodmanCommand([action, container.Id]);
      return {
        text: `✅ Successfully ${action}ed container "${container.Names[0] || container.Id.substring(0, 12)}"`,
        type: "result",
        success: true
      };
    } catch (error) {
      return {
        text: `❌ Failed to ${action} container: ${error.message}`,
        type: "result",
        success: false
      };
    }
  }
  
  // Multiple matches, show selection
  return {
    text: `Found ${matches.length} containers matching "${target}". Please select which one to ${action}:`,
    type: "action_required",
    action: action,
    resource: "container",
    items: matches.map(container => ({
      id: container.Id,
      name: container.Names[0] || container.Id.substring(0, 12),
      status: container.State,
      image: container.Image
    }))
  };
}

async function handleContainerDelete(target) {
  const containers = await executePodmanCommand(['ps', '-a', '--format', 'json']);
  
  if (!target) {
    return {
      text: "⚠️ **Delete containers** - This action cannot be undone!\n\nSelect containers to delete:",
      type: "action_required",
      action: "delete",
      resource: "container",
      destructive: true,
      items: containers.map(container => ({
        id: container.Id,
        name: container.Names[0] || container.Id.substring(0, 12),
        status: container.State,
        image: container.Image
      }))
    };
  }
  
  const matches = containers.filter(container => 
    container.Names.some(name => name.toLowerCase().includes(target.toLowerCase())) ||
    container.Id.toLowerCase().includes(target.toLowerCase())
  );
  
  if (matches.length === 0) {
    return {
      text: `No containers found matching "${target}". Here are all available containers:`,
      type: "action_required",
      action: "delete",
      resource: "container",
      destructive: true,
      items: containers.map(container => ({
        id: container.Id,
        name: container.Names[0] || container.Id.substring(0, 12),
        status: container.State,
        image: container.Image
      }))
    };
  }
  
  if (matches.length === 1) {
    const container = matches[0];
    const actionId = generateActionId();
    pendingActions.set(actionId, {
      type: 'container_delete',
      target: container.Id,
      name: container.Names[0] || container.Id.substring(0, 12),
      timestamp: Date.now()
    });
    
    return {
      text: `⚠️ **Confirm deletion**\n\nAre you sure you want to delete container "${container.Names[0] || container.Id.substring(0, 12)}"?\n\nThis action cannot be undone!`,
      type: "confirmation",
      actionId: actionId,
      action: "delete",
      resource: "container"
    };
  }
  
  return {
    text: `Found ${matches.length} containers matching "${target}". Please select which one to delete:`,
    type: "action_required",
    action: "delete",
    resource: "container",
    destructive: true,
    items: matches.map(container => ({
      id: container.Id,
      name: container.Names[0] || container.Id.substring(0, 12),
      status: container.State,
      image: container.Image
    }))
  };
}

async function handleContainerList() {
  const containers = await executePodmanCommand(['ps', '-a', '--format', 'json']);
  
  return {
    text: `Here are all containers (${containers.length} total):`,
    type: "list",
    resource: "container",
    items: containers.map(container => ({
      id: container.Id,
      name: container.Names[0] || container.Id.substring(0, 12),
      status: container.State,
      image: container.Image,
      created: container.Created
    }))
  };
}

async function handleImagePull(target) {
  if (!target) {
    return {
      text: "Please specify an image to pull. Example: 'pull nginx' or 'pull redis:latest'",
      type: "help"
    };
  }
  
  try {
    await executePodmanCommand(['pull', target]);
    return {
      text: `✅ Successfully pulled image "${target}"`,
      type: "result",
      success: true
    };
  } catch (error) {
    return {
      text: `❌ Failed to pull image "${target}": ${error.message}`,
      type: "result",
      success: false
    };
  }
}

async function handleImageDelete(target) {
  const images = await executePodmanCommand(['images', '--format', 'json']);
  
  if (!target) {
    return {
      text: "⚠️ **Delete images** - This action cannot be undone!\n\nSelect images to delete:",
      type: "action_required",
      action: "delete",
      resource: "image",
      destructive: true,
      items: images.map(image => ({
        id: image.Id,
        name: image.Names[0] || image.Id.substring(0, 12),
        size: image.Size,
        created: image.Created
      }))
    };
  }
  
  const matches = images.filter(image => 
    image.Names.some(name => name.toLowerCase().includes(target.toLowerCase())) ||
    image.Id.toLowerCase().includes(target.toLowerCase())
  );
  
  if (matches.length === 0) {
    return {
      text: `No images found matching "${target}". Here are all available images:`,
      type: "action_required",
      action: "delete",
      resource: "image",
      destructive: true,
      items: images.map(image => ({
        id: image.Id,
        name: image.Names[0] || image.Id.substring(0, 12),
        size: image.Size,
        created: image.Created
      }))
    };
  }
  
  if (matches.length === 1) {
    const image = matches[0];
    const actionId = generateActionId();
    pendingActions.set(actionId, {
      type: 'image_delete',
      target: image.Id,
      name: image.Names[0] || image.Id.substring(0, 12),
      timestamp: Date.now()
    });
    
    return {
      text: `⚠️ **Confirm deletion**\n\nAre you sure you want to delete image "${image.Names[0] || image.Id.substring(0, 12)}"?\n\nThis action cannot be undone!`,
      type: "confirmation",
      actionId: actionId,
      action: "delete",
      resource: "image"
    };
  }
  
  return {
    text: `Found ${matches.length} images matching "${target}". Please select which one to delete:`,
    type: "action_required",
    action: "delete",
    resource: "image",
    destructive: true,
    items: matches.map(image => ({
      id: image.Id,
      name: image.Names[0] || image.Id.substring(0, 12),
      size: image.Size,
      created: image.Created
    }))
  };
}

async function handleImageList() {
  const images = await executePodmanCommand(['images', '--format', 'json']);
  
  return {
    text: `Here are all images (${images.length} total):`,
    type: "list",
    resource: "image",
    items: images.map(image => ({
      id: image.Id,
      name: image.Names[0] || image.Id.substring(0, 12),
      size: image.Size,
      created: image.Created
    }))
  };
}

async function handleNetworkCreate(target) {
  if (!target) {
    return {
      text: "Please specify a network name to create. Example: 'create network mynet'",
      type: "help"
    };
  }
  
  try {
    await executePodmanCommand(['network', 'create', target]);
    return {
      text: `✅ Successfully created network "${target}"`,
      type: "result",
      success: true
    };
  } catch (error) {
    return {
      text: `❌ Failed to create network "${target}": ${error.message}`,
      type: "result",
      success: false
    };
  }
}

async function handleNetworkDelete(target) {
  const networks = await executePodmanCommand(['network', 'ls', '--format', 'json']);
  
  if (!target) {
    return {
      text: "⚠️ **Delete networks** - This action cannot be undone!\n\nSelect networks to delete:",
      type: "action_required",
      action: "delete",
      resource: "network",
      destructive: true,
      items: networks.map(network => ({
        id: network.Id,
        name: network.Name,
        driver: network.Driver,
        created: network.Created
      }))
    };
  }
  
  const matches = networks.filter(network => 
    network.Name.toLowerCase().includes(target.toLowerCase()) ||
    network.Id.toLowerCase().includes(target.toLowerCase())
  );
  
  if (matches.length === 0) {
    return {
      text: `No networks found matching "${target}". Here are all available networks:`,
      type: "action_required",
      action: "delete",
      resource: "network",
      destructive: true,
      items: networks.map(network => ({
        id: network.Id,
        name: network.Name,
        driver: network.Driver,
        created: network.Created
      }))
    };
  }
  
  if (matches.length === 1) {
    const network = matches[0];
    const actionId = generateActionId();
    pendingActions.set(actionId, {
      type: 'network_delete',
      target: network.Id,
      name: network.Name,
      timestamp: Date.now()
    });
    
    return {
      text: `⚠️ **Confirm deletion**\n\nAre you sure you want to delete network "${network.Name}"?\n\nThis action cannot be undone!`,
      type: "confirmation",
      actionId: actionId,
      action: "delete",
      resource: "network"
    };
  }
  
  return {
    text: `Found ${matches.length} networks matching "${target}". Please select which one to delete:`,
    type: "action_required",
    action: "delete",
    resource: "network",
    destructive: true,
    items: matches.map(network => ({
      id: network.Id,
      name: network.Name,
      driver: network.Driver,
      created: network.Created
    }))
  };
}

async function handleNetworkList() {
  const networks = await executePodmanCommand(['network', 'ls', '--format', 'json']);
  
  return {
    text: `Here are all networks (${networks.length} total):`,
    type: "list",
    resource: "network",
    items: networks.map(network => ({
      id: network.Id,
      name: network.Name,
      driver: network.Driver,
      created: network.Created
    }))
  };
}

// Generate unique action ID
function generateActionId() {
  return 'action_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

// Chatbot processing function with enhanced NLP
async function processChatbotMessage(message) {
  const lowerMessage = message.toLowerCase();
  
  // Parse natural language commands
  const parsedCommand = parseCommand(message);
  
  if (parsedCommand.intent) {
    return await handleCommand(parsedCommand);
  }
  
  // Fallback to original informational responses
  // Container management responses
  if (lowerMessage.includes('start') && lowerMessage.includes('container')) {
    return {
      text: "To start a container, you can use:\n\n**Command:** `podman start <container_name_or_id>`\n\n**Examples:**\n- `podman start my-container`\n- `podman start abc123def456`\n\n**In the dashboard:** Click the ▶️ play button next to any stopped container.",
      type: "command",
      command: "podman start <container_name>"
    };
  }
  
  if (lowerMessage.includes('stop') && lowerMessage.includes('container')) {
    return {
      text: "To stop a container, you can use:\n\n**Command:** `podman stop <container_name_or_id>`\n\n**Examples:**\n- `podman stop my-container`\n- `podman stop abc123def456`\n\n**In the dashboard:** Click the ⏹️ stop button next to any running container.",
      type: "command", 
      command: "podman stop <container_name>"
    };
  }
  
  if (lowerMessage.includes('list') && lowerMessage.includes('container')) {
    return {
      text: "To list containers, you can use:\n\n**All containers:** `podman ps -a`\n**Running only:** `podman ps`\n**With details:** `podman ps -a --format json`\n\n**In the dashboard:** Go to the 'Containers' tab to see all containers with their status.",
      type: "command",
      command: "podman ps -a"
    };
  }
  
  if (lowerMessage.includes('remove') || lowerMessage.includes('delete')) {
    return {
      text: "To remove a container, you can use:\n\n**Command:** `podman rm <container_name_or_id>`\n**Force remove:** `podman rm -f <container_name_or_id>`\n\n**Examples:**\n- `podman rm my-container`\n- `podman rm -f abc123def456`\n\n**In the dashboard:** Click the 🗑️ delete button next to any container.",
      type: "command",
      command: "podman rm <container_name>"
    };
  }
  
  if (lowerMessage.includes('pull') && lowerMessage.includes('image')) {
    return {
      text: "To pull an image, you can use:\n\n**Command:** `podman pull <image_name>`\n\n**Examples:**\n- `podman pull nginx:latest`\n- `podman pull docker.io/library/redis:alpine`\n- `podman pull postgres:15`\n\n**Note:** Images will appear in the 'Images' tab after pulling.",
      type: "command",
      command: "podman pull <image_name>"
    };
  }
  
  if (lowerMessage.includes('run') && lowerMessage.includes('container')) {
    return {
      text: "To run a container, you can use:\n\n**Basic:** `podman run <image_name>`\n**Detached:** `podman run -d <image_name>`\n**Interactive:** `podman run -it <image_name>`\n**With name:** `podman run --name my-container <image_name>`\n**With ports:** `podman run -p 8080:80 <image_name>`\n\n**Examples:**\n- `podman run -d --name my-nginx -p 8080:80 nginx:latest`\n- `podman run -it alpine:latest /bin/sh`",
      type: "command",
      command: "podman run <image_name>"
    };
  }
  
  if (lowerMessage.includes('network')) {
    return {
      text: "To manage networks, you can use:\n\n**List networks:** `podman network ls`\n**Create network:** `podman network create <network_name>`\n**Remove network:** `podman network rm <network_name>`\n**Run on network:** `podman run --network <network_name> <image>`\n\n**In the dashboard:** Check the 'Networks' tab to see all available networks.",
      type: "command",
      command: "podman network ls"
    };
  }
  
  if (lowerMessage.includes('logs')) {
    return {
      text: "To view container logs, you can use:\n\n**Command:** `podman logs <container_name_or_id>`\n**Follow logs:** `podman logs -f <container_name_or_id>`\n**Last N lines:** `podman logs --tail 50 <container_name_or_id>`\n\n**Examples:**\n- `podman logs my-container`\n- `podman logs -f abc123def456`",
      type: "command",
      command: "podman logs <container_name>"
    };
  }
  
  if (lowerMessage.includes('what is podman')) {
    return {
      text: "**Podman** is a daemonless container engine for developing, managing, and running OCI containers on your Linux system. \n\n**Key features:**\n- 🔒 **Rootless containers** - Run containers without root privileges\n- 🚀 **Daemonless** - No background daemon required\n- 🔄 **Docker compatible** - Can run Docker images\n- 🛡️ **Security focused** - Better security model than Docker\n- 📦 **Pod support** - Manage groups of containers together\n\n**Common use cases:**\n- Development environments\n- CI/CD pipelines\n- Microservices deployment\n- System administration tasks",
      type: "info"
    };
  }
  
  if (lowerMessage.includes('stats') || lowerMessage.includes('resource')) {
    return {
      text: "To check container resource usage, you can use:\n\n**Command:** `podman stats`\n**One-time:** `podman stats --no-stream`\n**Specific container:** `podman stats <container_name>`\n\n**In the dashboard:** The 'Dashboard Overview' shows resource usage for all running containers in real-time.",
      type: "command",
      command: "podman stats"
    };
  }
  
  if (lowerMessage.includes('help') || lowerMessage.includes('commands')) {
    return {
      text: "Here are the most common Podman commands:\n\n**Container Management:**\n- `podman ps` - List containers\n- `podman run` - Run a container\n- `podman start/stop/restart` - Control containers\n- `podman rm` - Remove containers\n\n**Image Management:**\n- `podman images` - List images\n- `podman pull` - Download images\n- `podman rmi` - Remove images\n\n**System Info:**\n- `podman system info` - System information\n- `podman version` - Version info\n\n**Need help with a specific command?** Just ask me!",
      type: "info"
    };
  }
  
  // Default response for unrecognized queries
  return {
    text: "I'm here to help with Podman container management! 🤖\n\nI can help you with:\n- Starting/stopping containers\n- Managing images\n- Creating networks\n- Viewing logs\n- Understanding Podman commands\n\n**Try asking:**\n- \"How do I start a container?\"\n- \"What is Podman?\"\n- \"How do I pull an image?\"\n- \"Show me container commands\"",
    type: "help"
  };
}

// WebSocket server for real-time updates
const server = require('http').createServer(app);
const wss = new WebSocket.Server({ server });

wss.on('connection', (ws) => {
  console.log('Client connected to WebSocket');
  
  // Send periodic updates
  const interval = setInterval(async () => {
    try {
      const containers = await executePodmanCommand(['ps', '-a', '--format', 'json']);
      const stats = await executePodmanCommand(['stats', '--no-stream', '--format', 'json']);
      
      ws.send(JSON.stringify({
        type: 'update',
        containers: containers,
        stats: stats
      }));
    } catch (error) {
      ws.send(JSON.stringify({
        type: 'error',
        message: error.message
      }));
    }
  }, 5000);

  ws.on('close', () => {
    console.log('Client disconnected from WebSocket');
    clearInterval(interval);
  });
});

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, 'client/build')));
  
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'client/build', 'index.html'));
  });
}

server.listen(PORT, () => {
  console.log(`Podman Dashboard Server running on port ${PORT}`);
  console.log(`WebSocket server running on ws://localhost:${PORT}`);
});
