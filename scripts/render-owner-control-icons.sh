#!/bin/bash
set -euo pipefail
export PATH=/opt/node-22.23.5/bin:/usr/bin:/bin
cd /root/.cache/irkportal-closeout-tools/owner-inbox-qa-20261224
node --input-type=module -e 'import sharp from "sharp"; const root="/mnt/d/AI_WORKSPACE/Projects/PoleznoProIrkutsk/Worktrees/owner-notifications-20261224/public/owner-control"; for(const size of [192,512]) await sharp(root+"/icon.svg").resize(size,size).png().toFile(root+"/icon-"+size+".png")'
