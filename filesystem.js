// Virtual Filesystem
class VirtualFS {
    constructor() {
        this.root = {
            type: 'dir',
            name: '/',
            permissions: 'drwxr-xr-x',
            owner: 'root',
            group: 'root',
            children: {}
        };
        this._buildDefaultFS();
    }

    _buildDefaultFS() {
        // System directories
        this._mkdirp('/bin');
        this._mkdirp('/sbin');
        this._mkdirp('/etc');
        this._mkdirp('/etc/nginx');
        this._mkdirp('/etc/cron.d');
        this._mkdirp('/home/student');
        this._mkdirp('/home/student/Documents');
        this._mkdirp('/home/student/Downloads');
        this._mkdirp('/home/student/projects');
        this._mkdirp('/home/student/projects/webapp');
        this._mkdirp('/home/student/logs');
        this._mkdirp('/home/student/.ssh');
        this._mkdirp('/home/student/.config');
        this._mkdirp('/tmp');
        this._mkdirp('/usr/bin');
        this._mkdirp('/usr/local/bin');
        this._mkdirp('/usr/share/man');
        this._mkdirp('/var/log');
        this._mkdirp('/var/log/nginx');
        this._mkdirp('/var/tmp');
        this._mkdirp('/var/www/html');
        this._mkdirp('/opt');
        this._mkdirp('/proc');
        this._mkdirp('/dev');
        this._mkdirp('/root');
        this._mkdirp('/mnt');
        this._mkdirp('/media');
        this._mkdirp('/srv');

        // System files
        this._writeFile('/etc/hostname', 'linux-lab');
        this._writeFile('/etc/os-release', `NAME="Ubuntu"
VERSION="22.04.3 LTS (Jammy Jellyfish)"
ID=ubuntu
ID_LIKE=debian
PRETTY_NAME="Ubuntu 22.04.3 LTS"
VERSION_ID="22.04"
HOME_URL="https://www.ubuntu.com/"
SUPPORT_URL="https://help.ubuntu.com/"
BUG_REPORT_URL="https://bugs.launchpad.net/ubuntu/"`);

        this._writeFile('/etc/passwd', `root:x:0:0:root:/root:/bin/bash
daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin
www-data:x:33:33:www-data:/var/www:/usr/sbin/nologin
sshd:x:105:65534::/run/sshd:/usr/sbin/nologin
student:x:1000:1000:Student User:/home/student:/bin/bash
alice:x:1001:1001:Alice Developer:/home/alice:/bin/bash`);

        this._writeFile('/etc/group', `root:x:0:
daemon:x:1:
sudo:x:27:student
www-data:x:33:
student:x:1000:
alice:x:1001:
developers:x:1002:student,alice`);

        this._writeFile('/etc/shadow', 'Permission denied: cannot read /etc/shadow', 'root', 'root', '-rw-------');

        this._writeFile('/etc/hosts', `127.0.0.1   localhost
127.0.1.1   linux-lab
192.168.1.10  webserver
192.168.1.20  dbserver
::1         localhost ip6-localhost ip6-loopback`);

        this._writeFile('/etc/resolv.conf', `nameserver 8.8.8.8
nameserver 8.8.4.4
search localdomain`);

        this._writeFile('/etc/fstab', `/dev/sda1   /       ext4    errors=remount-ro   0   1
/dev/sda2   /home   ext4    defaults            0   2
/dev/sda3   none    swap    sw                  0   0
tmpfs       /tmp    tmpfs   defaults            0   0`);

        this._writeFile('/etc/nginx/nginx.conf', `user www-data;
worker_processes auto;
pid /run/nginx.pid;

events {
    worker_connections 768;
}

http {
    sendfile on;
    tcp_nopush on;
    types_hash_max_size 2048;

    include /etc/nginx/mime.types;
    default_type application/octet-stream;

    access_log /var/log/nginx/access.log;
    error_log /var/log/nginx/error.log;

    server {
        listen 80 default_server;
        root /var/www/html;
        index index.html;
        server_name _;

        location / {
            try_files $uri $uri/ =404;
        }
    }
}`);

        this._writeFile('/etc/crontab', `SHELL=/bin/bash
PATH=/sbin:/bin:/usr/sbin:/usr/bin

# m h dom mon dow user command
*/5 * * * *  root  /usr/bin/apt-get update -q
0   2 * * *  root  /usr/sbin/logrotate /etc/logrotate.conf
30  3 * * 0  root  /usr/bin/find /tmp -mtime +7 -delete`);

        this._writeFile('/etc/sudoers', `# /etc/sudoers
root    ALL=(ALL:ALL) ALL
%sudo   ALL=(ALL:ALL) ALL
student ALL=(ALL) NOPASSWD: ALL`, 'root', 'root', '-r--r-----');

        // Log files
        this._writeFile('/var/log/syslog', `Apr 16 08:00:01 linux-lab systemd[1]: Started Session 1 of user student.
Apr 16 08:00:02 linux-lab systemd[1]: Starting Network Manager...
Apr 16 08:00:03 linux-lab NetworkManager[412]: <info> NetworkManager is starting
Apr 16 08:00:04 linux-lab systemd[1]: Started Network Manager.
Apr 16 08:00:05 linux-lab sshd[523]: Server listening on 0.0.0.0 port 22.
Apr 16 08:00:06 linux-lab sshd[523]: Server listening on :: port 22.
Apr 16 08:01:22 linux-lab sshd[1024]: Accepted publickey for student
Apr 16 08:05:00 linux-lab CRON[1500]: (root) CMD (/usr/bin/apt-get update -q)
Apr 16 08:10:00 linux-lab CRON[1501]: (root) CMD (/usr/bin/apt-get update -q)
Apr 16 08:15:33 linux-lab sudo: student : TTY=pts/0 ; PWD=/home/student ; USER=root ; COMMAND=/bin/apt update`);

        this._writeFile('/var/log/auth.log', `Apr 16 08:01:22 linux-lab sshd[1024]: Accepted publickey for student from 192.168.1.100 port 54321
Apr 16 08:01:22 linux-lab sshd[1024]: pam_unix(sshd:session): session opened for user student
Apr 16 08:05:11 linux-lab sudo: student : TTY=pts/0 ; PWD=/home/student ; USER=root ; COMMAND=/bin/ls /root
Apr 16 08:12:45 linux-lab sshd[1200]: Failed password for invalid user admin from 10.0.0.5 port 22
Apr 16 08:12:48 linux-lab sshd[1200]: Failed password for invalid user admin from 10.0.0.5 port 22
Apr 16 08:12:50 linux-lab sshd[1200]: Failed password for invalid user admin from 10.0.0.5 port 22`);

        this._writeFile('/var/log/nginx/access.log', `192.168.1.50 - - [16/Apr/2026:08:00:12 +0000] "GET / HTTP/1.1" 200 612 "-" "Mozilla/5.0"
192.168.1.50 - - [16/Apr/2026:08:00:13 +0000] "GET /style.css HTTP/1.1" 200 1024 "-" "Mozilla/5.0"
192.168.1.55 - - [16/Apr/2026:08:01:05 +0000] "GET /api/users HTTP/1.1" 200 2048 "-" "curl/7.81.0"
192.168.1.55 - - [16/Apr/2026:08:02:30 +0000] "POST /api/login HTTP/1.1" 401 128 "-" "curl/7.81.0"
10.0.0.5 - - [16/Apr/2026:08:05:00 +0000] "GET /admin HTTP/1.1" 403 162 "-" "sqlmap/1.6"
10.0.0.5 - - [16/Apr/2026:08:05:01 +0000] "GET /../../etc/passwd HTTP/1.1" 400 166 "-" "sqlmap/1.6"
192.168.1.60 - - [16/Apr/2026:08:10:22 +0000] "GET / HTTP/1.1" 200 612 "-" "Mozilla/5.0"
192.168.1.60 - - [16/Apr/2026:08:10:23 +0000] "GET /about HTTP/1.1" 404 162 "-" "Mozilla/5.0"`);

        this._writeFile('/var/log/nginx/error.log', `2026/04/16 08:05:00 [error] 1234#1234: *5 access forbidden by rule, client: 10.0.0.5
2026/04/16 08:10:23 [error] 1234#1234: *8 open() "/var/www/html/about" failed (2: No such file or directory)`);

        this._writeFile('/var/www/html/index.html', `<!DOCTYPE html>
<html>
<head><title>Welcome to Linux Lab</title></head>
<body>
<h1>Welcome to Linux Lab Web Server</h1>
<p>If you see this page, nginx is working correctly.</p>
</body>
</html>`);

        // Home directory files
        this._writeFile('/home/student/.bashrc', `# ~/.bashrc: executed by bash for non-login shells.
export PATH="/usr/local/bin:/usr/bin:/bin"
export EDITOR=nano
alias ll='ls -la'
alias la='ls -a'
alias ..='cd ..'
alias grep='grep --color=auto'
PS1='\\u@\\h:\\w\\$ '`);

        this._writeFile('/home/student/.bash_history', '');

        this._writeFile('/home/student/.profile', `# ~/.profile: executed by the command interpreter for login shells.
if [ -d "$HOME/bin" ] ; then
    PATH="$HOME/bin:$PATH"
fi`);

        this._writeFile('/home/student/.ssh/known_hosts', '');
        this._writeFile('/home/student/.ssh/authorized_keys', 'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAAB... student@local');

        // ========== PRACTICE FILES ==========

        // Projects
        this._writeFile('/home/student/projects/hello.py', `#!/usr/bin/env python3
"""A simple Hello World program."""

def greet(name):
    """Return a greeting message."""
    return f"Hello, {name}! Welcome to Linux."

if __name__ == "__main__":
    print(greet("Student"))
    print("Keep learning, keep growing!")
`);

        this._writeFile('/home/student/projects/webapp/index.html', `<!DOCTYPE html>
<html>
<head><title>My App</title></head>
<body><h1>Hello World</h1></body>
</html>`);

        this._writeFile('/home/student/projects/webapp/app.js', `const http = require('http');

const server = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('Hello from Node.js!');
});

server.listen(3000, () => {
    console.log('Server running on port 3000');
});`);

        this._writeFile('/home/student/projects/webapp/package.json', `{
  "name": "webapp",
  "version": "1.0.0",
  "description": "A simple web application",
  "main": "app.js",
  "scripts": {
    "start": "node app.js",
    "test": "echo \\"No tests yet\\""
  },
  "author": "student",
  "license": "MIT"
}`);

        this._writeFile('/home/student/projects/deploy.sh', `#!/bin/bash
# Deployment script for webapp

set -e

echo "Starting deployment..."
echo "Building application..."
sleep 2
echo "Running tests..."
sleep 1
echo "Deploying to production..."
sleep 2
echo "Deployment complete!"

# Log the deployment
echo "$(date): Deployed by $(whoami)" >> /var/log/deploy.log`);

        this._writeFile('/home/student/projects/Makefile', `# Makefile for the project

.PHONY: all build test clean deploy

all: build test

build:
\t@echo "Building project..."
\t@mkdir -p dist
\t@cp webapp/index.html dist/

test:
\t@echo "Running tests..."
\t@echo "All tests passed!"

clean:
\t@rm -rf dist
\t@echo "Cleaned build artifacts"

deploy: build test
\t@bash deploy.sh`);

        // Notes & reference files
        this._writeFile('/home/student/projects/notes.txt', `Linux Terminal Cheat Sheet
==========================

Navigation:
  cd /path/to/dir   - Change directory
  cd ..             - Go up one level
  cd ~              - Go to home directory
  pwd               - Show current directory
  ls                - List files
  ls -la            - List all files with details

File Operations:
  cat file          - Display file contents
  touch file        - Create empty file
  mkdir dir         - Create directory
  rm file           - Remove file
  rm -r dir         - Remove directory
  cp src dest       - Copy file
  mv src dest       - Move/rename file

Searching:
  grep pattern file - Search in file
  find / -name file - Find files

Permissions:
  chmod 755 file    - Change permissions
  chown user file   - Change owner
  chown user:grp f  - Change owner & group
  r=4, w=2, x=1

Pipe and Redirect:
  cmd > file        - Write output to file
  cmd >> file       - Append output to file
  cmd1 | cmd2       - Pipe output

Networking:
  ping host         - Test connectivity
  curl url          - Fetch URL content
  ip addr           - Show IP addresses
  ss -tulnp         - Show listening ports

Process Management:
  ps aux            - List all processes
  kill PID          - Kill process
  kill -9 PID       - Force kill process
  top               - System monitor

System Admin:
  sudo command      - Run as root
  systemctl status  - Check service status
  df -h             - Disk space
  du -sh dir        - Directory size
  free -h           - Memory usage
`);

        this._writeFile('/home/student/projects/data.csv', `id,name,score,grade
1,Alice,95,A
2,Bob,87,B
3,Charlie,92,A
4,Diana,78,C
5,Eve,88,B
6,Frank,91,A
7,Grace,73,C
8,Hank,85,B
9,Ivy,96,A
10,Jack,69,D`);

        this._writeFile('/home/student/projects/users.txt', `alice:developer:active
bob:designer:active
charlie:devops:active
diana:developer:inactive
eve:manager:active
frank:developer:active
grace:designer:inactive
hank:devops:active`);

        this._writeFile('/home/student/projects/config.ini', `[database]
host=localhost
port=5432
name=myapp_db
user=dbadmin
password=secret123

[redis]
host=localhost
port=6379

[app]
debug=true
port=8080
workers=4
log_level=info`);

        // Log files for practice
        this._writeFile('/home/student/logs/app.log', `2026-04-16 08:00:01 INFO  Server started on port 8080
2026-04-16 08:00:02 INFO  Connected to database
2026-04-16 08:00:05 INFO  Cache initialized
2026-04-16 08:01:12 INFO  User alice logged in
2026-04-16 08:02:30 WARN  Slow query detected: 2.3s
2026-04-16 08:03:15 INFO  User bob logged in
2026-04-16 08:05:00 ERROR Connection to redis failed: timeout
2026-04-16 08:05:01 WARN  Retrying redis connection...
2026-04-16 08:05:03 INFO  Redis reconnected
2026-04-16 08:10:22 ERROR NullPointerException at UserService.java:42
2026-04-16 08:10:22 ERROR Stack trace: at com.app.service.UserService.getUser()
2026-04-16 08:12:45 INFO  User charlie logged in
2026-04-16 08:15:00 INFO  Scheduled job: cleanup started
2026-04-16 08:15:05 INFO  Cleanup removed 23 expired sessions
2026-04-16 08:20:10 WARN  Memory usage at 85%
2026-04-16 08:25:00 ERROR OutOfMemoryError: Java heap space
2026-04-16 08:25:01 ERROR Application crashed, restarting...
2026-04-16 08:25:05 INFO  Server restarted on port 8080`);

        this._writeFile('/home/student/logs/access.log', `192.168.1.50 GET  /index.html      200 1024 0.012s
192.168.1.51 POST /api/users       201  256 0.045s
192.168.1.50 GET  /api/products    200 4096 0.230s
192.168.1.55 GET  /api/users/1     200  128 0.008s
192.168.1.50 PUT  /api/users/1     200  128 0.032s
192.168.1.55 DELETE /api/users/5   204    0 0.015s
10.0.0.5    GET  /admin           403  162 0.002s
10.0.0.5    POST /api/login       401  128 0.005s
10.0.0.5    POST /api/login       401  128 0.003s
10.0.0.5    POST /api/login       401  128 0.004s
192.168.1.60 GET  /api/products    200 4096 0.180s
192.168.1.60 GET  /api/orders      200 2048 0.095s`);

        this._writeFile('/home/student/logs/errors.log', `[2026-04-16 08:05:00] CRITICAL: Redis connection timeout after 30s
[2026-04-16 08:10:22] ERROR: NullPointerException in UserService.getUser(id=null)
[2026-04-16 08:25:00] CRITICAL: OutOfMemoryError - heap space exhausted (max: 512MB, used: 510MB)
[2026-04-16 08:25:01] ERROR: Application crashed unexpectedly, exit code 137`);

        // Documents
        this._writeFile('/home/student/Documents/readme.txt', `Welcome to the Linux Terminal Simulator!
=========================================

This is a browser-based Linux terminal designed to help
you learn Linux commands in a safe environment.

Try these commands to get started:
  1. ls -la              (list files in detail)
  2. cd projects         (enter the projects folder)
  3. cat notes.txt       (read the cheat sheet)
  4. mkdir test          (create a new directory)
  5. echo "hello" > myfile.txt  (create a file)

Type 'help' for a list of all available commands.
Type 'man <command>' for detailed help on a command.
Type 'tutorial' to start the interactive learning mode!

Happy learning!
`);

        this._writeFile('/home/student/Documents/server-ips.txt', `Production Servers:
  web-01    192.168.1.10
  web-02    192.168.1.11
  db-master 192.168.1.20
  db-slave  192.168.1.21
  redis-01  192.168.1.30

Staging Servers:
  staging   192.168.2.10
  staging-db 192.168.2.20`);

        this._writeFile('/home/student/Downloads/example.sh', `#!/bin/bash
# Example shell script

echo "=== System Info ==="
echo "User: $(whoami)"
echo "Host: $(hostname)"
echo "Date: $(date)"
echo "==================="
`);

        this._writeFile('/home/student/Downloads/backup.sh', `#!/bin/bash
# Backup script
set -e

BACKUP_DIR="/tmp/backups"
SOURCE_DIR="/home/student/projects"
DATE=$(date +%Y%m%d)

mkdir -p "$BACKUP_DIR"
tar -czf "$BACKUP_DIR/projects-$DATE.tar.gz" "$SOURCE_DIR"
echo "Backup completed: $BACKUP_DIR/projects-$DATE.tar.gz"

# Cleanup backups older than 7 days
find "$BACKUP_DIR" -name "*.tar.gz" -mtime +7 -delete
echo "Old backups cleaned up"
`);

        this._writeFile('/home/student/Downloads/install.sh', `#!/bin/bash
# Installation script
echo "Checking dependencies..."
echo "Installing packages..."
echo "Configuring system..."
echo "Installation complete!"
echo ""
echo "Run 'systemctl start myapp' to start the application"
`);

        // Proc files (simulated)
        this._writeFile('/proc/version', 'Linux version 5.15.0-88-generic (buildd@lcy02-amd64-032) (gcc (Ubuntu 11.4.0-1ubuntu1~22.04) 11.4.0)');
        this._writeFile('/proc/cpuinfo', `processor\t: 0
vendor_id\t: GenuineIntel
cpu family\t: 6
model name\t: Intel(R) Core(TM) i7-10700K CPU @ 3.80GHz
cpu MHz\t\t: 3800.000
cache size\t: 16384 KB
cpu cores\t: 8`);

        this._writeFile('/proc/meminfo', `MemTotal:       16384000 kB
MemFree:         8234512 kB
MemAvailable:   12456780 kB
Buffers:          524288 kB
Cached:          3145728 kB
SwapTotal:       4194304 kB
SwapFree:        4194304 kB`);

        this._writeFile('/proc/uptime', '86400.50 172800.25');
        this._writeFile('/proc/loadavg', '0.15 0.10 0.05 1/120 1337');
    }

    _mkdirp(path) {
        const parts = path.split('/').filter(Boolean);
        let current = this.root;
        for (const part of parts) {
            if (!current.children[part]) {
                current.children[part] = {
                    type: 'dir',
                    name: part,
                    permissions: 'drwxr-xr-x',
                    owner: path.startsWith('/root') || path.startsWith('/etc') || path.startsWith('/var') || path.startsWith('/usr') ? 'root' : 'student',
                    group: path.startsWith('/root') || path.startsWith('/etc') || path.startsWith('/var') || path.startsWith('/usr') ? 'root' : 'student',
                    children: {},
                    modified: new Date()
                };
            }
            current = current.children[part];
        }
    }

    _writeFile(path, content, owner, group, permissions) {
        const parts = path.split('/').filter(Boolean);
        const fileName = parts.pop();
        let current = this.root;
        for (const part of parts) {
            if (!current.children[part]) return false;
            current = current.children[part];
        }
        const isHome = path.startsWith('/home/student');
        current.children[fileName] = {
            type: 'file',
            name: fileName,
            content: content,
            permissions: permissions || (fileName.endsWith('.sh') ? '-rwxr-xr-x' : '-rw-r--r--'),
            owner: owner || (isHome ? 'student' : 'root'),
            group: group || (isHome ? 'student' : 'root'),
            size: content.length,
            modified: new Date(),
            links: 1
        };
    }

    resolvePath(path, cwd) {
        if (!path) return cwd;
        if (path.startsWith('~')) {
            path = '/home/student' + path.slice(1);
        }
        if (!path.startsWith('/')) {
            path = cwd + '/' + path;
        }
        const parts = path.split('/').filter(Boolean);
        const resolved = [];
        for (const part of parts) {
            if (part === '.') continue;
            if (part === '..') {
                resolved.pop();
            } else {
                resolved.push(part);
            }
        }
        return '/' + resolved.join('/');
    }

    getNode(path) {
        if (path === '/') return this.root;
        const parts = path.split('/').filter(Boolean);
        let current = this.root;
        for (const part of parts) {
            if (!current || current.type !== 'dir' || !current.children[part]) {
                return null;
            }
            current = current.children[part];
        }
        return current;
    }

    getParentAndName(path) {
        const parts = path.split('/').filter(Boolean);
        const name = parts.pop();
        const parentPath = '/' + parts.join('/');
        const parent = this.getNode(parentPath || '/');
        return { parent, name, parentPath: parentPath || '/' };
    }

    listDir(path) {
        const node = this.getNode(path);
        if (!node || node.type !== 'dir') return null;
        return Object.values(node.children);
    }

    readFile(path) {
        const node = this.getNode(path);
        if (!node || node.type !== 'file') return null;
        return node.content;
    }

    writeFile(path, content) {
        const { parent, name } = this.getParentAndName(path);
        if (!parent || parent.type !== 'dir') return false;
        if (parent.children[name] && parent.children[name].type === 'dir') return false;
        parent.children[name] = {
            type: 'file',
            name: name,
            content: content,
            permissions: '-rw-r--r--',
            owner: 'student',
            group: 'student',
            size: content.length,
            modified: new Date(),
            links: 1
        };
        return true;
    }

    appendFile(path, content) {
        const node = this.getNode(path);
        if (node && node.type === 'file') {
            node.content += content;
            node.size = node.content.length;
            node.modified = new Date();
            return true;
        }
        return this.writeFile(path, content);
    }

    mkdir(path) {
        const { parent, name } = this.getParentAndName(path);
        if (!parent || parent.type !== 'dir') return 'no-parent';
        if (parent.children[name]) return 'exists';
        parent.children[name] = {
            type: 'dir',
            name: name,
            permissions: 'drwxr-xr-x',
            owner: 'student',
            group: 'student',
            children: {},
            modified: new Date()
        };
        return 'ok';
    }

    remove(path, recursive) {
        const { parent, name } = this.getParentAndName(path);
        if (!parent || !parent.children[name]) return 'not-found';
        const node = parent.children[name];
        if (node.type === 'dir' && Object.keys(node.children).length > 0 && !recursive) {
            return 'not-empty';
        }
        delete parent.children[name];
        return 'ok';
    }

    copy(src, dest) {
        const srcNode = this.getNode(src);
        if (!srcNode) return 'not-found';
        const clone = JSON.parse(JSON.stringify(srcNode));
        const { parent, name } = this.getParentAndName(dest);
        if (!parent) return 'no-parent';
        if (parent.children[name] && parent.children[name].type === 'dir') {
            parent.children[name].children[srcNode.name] = clone;
        } else {
            clone.name = name;
            parent.children[name] = clone;
        }
        return 'ok';
    }

    move(src, dest) {
        const result = this.copy(src, dest);
        if (result !== 'ok') return result;
        this.remove(src, true);
        return 'ok';
    }

    findFiles(startPath, pattern) {
        const results = [];
        const regex = new RegExp('^' + pattern.replace(/\*/g, '.*').replace(/\?/g, '.') + '$');

        const walk = (node, currentPath) => {
            if (regex.test(node.name)) {
                results.push(currentPath);
            }
            if (node.type === 'dir') {
                for (const [name, child] of Object.entries(node.children)) {
                    walk(child, currentPath === '/' ? '/' + name : currentPath + '/' + name);
                }
            }
        };

        const startNode = this.getNode(startPath);
        if (startNode) walk(startNode, startPath);
        return results;
    }

    // Calculate total size of a directory recursively
    getDirSize(path) {
        const node = this.getNode(path);
        if (!node) return 0;
        if (node.type === 'file') return node.size || 0;
        let total = 0;
        for (const child of Object.values(node.children)) {
            if (child.type === 'file') total += child.size || 0;
            else {
                const childPath = path === '/' ? '/' + child.name : path + '/' + child.name;
                total += this.getDirSize(childPath);
            }
        }
        return total;
    }
}
