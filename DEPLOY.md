# Deploy to AWS EC2

1. In AWS Billing, create a budget alert.
2. Launch an EC2 instance: Ubuntu, a type marked free tier eligible. Allow SSH (port 22) from your IP only and HTTP (port 80) from anywhere.
3. In Atlas, under Network Access, add the instance's public IP.
4. Connect with EC2 Instance Connect or SSH, then run:

```
sudo apt update && sudo apt install -y docker.io git
git clone https://github.com/YOUR-USERNAME/demoready.git
cd demoready
nano .env
```

5. Put these two lines in `.env`, without quotes, then save:

```
MONGODB_URI=your_connection_string
JWT_SECRET=a_long_random_string
```

6. Build and start:

```
sudo docker build -t demoready .
sudo docker run -d --name demoready --restart unless-stopped -p 80:5000 --env-file .env demoready
curl http://localhost/api/health
```

Open `http://YOUR-PUBLIC-IP`. To run the simulator against it from your laptop (Command Prompt):

```
set API_URL=http://YOUR-PUBLIC-IP/api/heartbeats
node simulator.js DEVICE_KEY dying
```

This setup uses plain HTTP, so passwords are not encrypted in transit. Use a throwaway password.
