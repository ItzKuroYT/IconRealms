#!/bin/sh
# Deploy the latest commit of the vps-hosting branch to iconrealms.net
set -e
sudo git -C /srv/iconrealms/app pull -q --ff-only /home/kuro/IconRealms/IconRealms vps-hosting
sudo systemctl restart iconrealms
sleep 1
systemctl is-active iconrealms
