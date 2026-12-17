server {

    # redirect welsh URL plus rewrite URL shown in header
    listen 80;
    listen  [::]:80;
    root /var/www/html;
    server_name test.metadata.cyfoethnaturiol.cymru;

    location /geonetwork {

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_pass      http://geonetwork:8080;

        # update headers to prevent duplication
        # the default values are set in default.local
        add_header X-Frame-Options $hdr_x_frame_options;

        # add security headers for NRW
        # the default values are set in default.local
        add_header Strict-Transport-Security $hdr_strict_transport_security;
        add_header X-Content-Type-Options $hdr_x_content_type_options;

        #limit_req zone=ip burst=100 delay=75;
        client_max_body_size 30M;
        proxy_send_timeout          36000;
        proxy_read_timeout         36000;
        send_timeout                36000;
        proxy_intercept_errors on;
        error_page 404 /404.html;
        #if ($http_x_forwarded_proto = "http") {
            #           rewrite ^/(.*)$ https://$host$request_uri;
            #      }
    }


    # originally land on the Welsh site,
    # while still allowing users to switch to English

    location = / {
        return 302 /geonetwork/srv/wel/catalog.search;
    }

    location = /geonetwork {
        return 302 /geonetwork/srv/wel/catalog.search;
    }

    location = /geonetwork/ {
        return 302 /geonetwork/srv/wel/catalog.search;
    }

    access_log /var/log/nginx/cy-access.log;
    error_log /var/log/nginx/cy-error.log;
}
