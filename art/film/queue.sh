# Renders every shot in turn, after whatever's rendering now. Stop and start it as you like: frames done are kept.
cd "$(dirname "$0")"
for x in $(cat queue.txt); do
  mkdir -p out/$x; [[ -f blend/$x.blend ]] || blender -b --python shots.py -- $x save > out/$x.save.log 2>&1
  n=$(cat blend/$x.n 2>/dev/null || grep -h SAVED out/$x.save.log | awk '{print $2}'); echo "$(date +%H:%M) START $x $n"
  blender -b blend/$x.blend --python frames.py -- out/$x 100 1:$((n+1)) > out/$x.log 2>&1; echo "$(date +%H:%M) DONE $x $(ls out/$x | grep -c '^0')"
done
