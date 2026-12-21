import { motion, useInView, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react'
import { useEffect, useRef } from 'react'
import cloud1 from './cloud-1.webp'
import cloud2 from './cloud-2.webp'
import cloud3 from './cloud-3.webp'
import still from './earth.webp'
import film from './earth.mp4'
import { useResting } from './MotionPause'
import { FOLLOW } from './timing'

/** The clouds in front of the Earth, and how many pixels to the side each one starts. */
const CLOUDS = [
  { src: cloud3, from: -160, className: '-bottom-[34%] -left-[4%] w-[62%]' },
  { src: cloud1, from: 160, className: '-right-[4%] -bottom-[38%] w-[66%]' },
  { src: cloud2, from: 90, className: '-bottom-[14%] left-[18%] w-[60%]' },
]

/** The Earth turning above the clouds. The film loads and plays only near the screen, and rests with the rest of the page. */
export function Earth() {
  const sky = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const inView = useInView(sky, { margin: '200px' })
  const playing = !useResting() && inView
  const reduced = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: sky, offset: ['start end', 'center center'] })
  const progress = useSpring(scrollYProgress, FOLLOW)
  const y = useTransform(progress, [0, 1], [140, 0])
  useEffect(() => {
    if (playing) video.current?.play()?.catch(() => { /* Not allowed to play, as in a phone's power saving mode: the picture stays. */ })
    else video.current?.pause()
  }, [playing])
  return (
    <div ref={sky} role="img" aria-label="The Earth turning above a layer of clouds" className="relative w-full">
      {/* The film has a white background: only what is darker than the page shows. */}
      <motion.div style={reduced ? undefined : { y }} className="mx-auto w-[72%] mix-blend-darken [mask-image:linear-gradient(#000_80%,transparent)]">
        <video ref={video} src={film} poster={still} width={700} height={396} preload="none" loop muted playsInline tabIndex={-1} className="w-full" />
      </motion.div>
      {CLOUDS.map((cloud, i) => <Cloud key={i} {...cloud} progress={progress} reduced={!!reduced} />)}
    </div>
  )
}

function Cloud({ src, from, progress, reduced, className }: { src: string; from: number; progress: MotionValue<number>; reduced: boolean; className: string }) {
  const x = useTransform(progress, [0, 1], [from, 0])
  return <motion.img src={src} alt="" loading="lazy" style={reduced ? undefined : { x }} className={`absolute max-w-none ${className}`} />
}
