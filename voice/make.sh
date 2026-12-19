#!/bin/zsh
# VOICEVOX で声を作る: make.sh <名前> <話者ID> <文> [速さ]
n=$1; sp=$2; txt=$3; spd=${4:-0.95}
q=$(curl -s -X POST "localhost:50021/audio_query?speaker=$sp" --get --data-urlencode "text=$txt")
q=$(echo $q | python3 -c "import json,sys;d=json.load(sys.stdin);d['speedScale']=$spd;d['intonationScale']=0.8;d['prePhonemeLength']=0.05;d['postPhonemeLength']=0.2;print(json.dumps(d))")
curl -s -X POST "localhost:50021/synthesis?speaker=$sp" -H 'Content-Type: application/json' -d "$q" -o /tmp/v_$n.wav
ffmpeg -v error -y -i /tmp/v_$n.wav -ac 1 -af "loudnorm=I=-18:TP=-2" -b:a 96k $n.mp3 && echo "$n $(ffprobe -v error -show_entries format=duration -of csv=p=0 $n.mp3)"
