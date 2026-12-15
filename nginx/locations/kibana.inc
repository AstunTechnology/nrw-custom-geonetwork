# Kibana / Dashboards integration
location = /geonetwork/dashboards {
    return 301 https://$host/geonetwork/dashboards/;
}

location /geonetwork/dashboards/ {
    proxy_pass http://kibana:5601;
    proxy_http_version 1.1;

    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto https;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header X-Forwarded-Port 443;

    # WebSocket headers for Kibana UI
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";

    # Prevent duplicate or restrictive frame headers
    proxy_hide_header X-Frame-Options;
	add_header Content-Security-Policy "frame-ancestors 'self' $scheme://$host; frame-src 'self' $scheme://$host" always;

    # Buffer tuning for Kibana responses
    proxy_buffer_size 128k;
    proxy_buffers 4 256k;
    proxy_busy_buffers_size 256k;
}