import { useMemo } from 'react'
// Loads R3F's JSX element types (<mesh>, <group>, …).
import type {} from '@react-three/fiber'
import type { AvatarLook } from './avatarLooks'
import { BROW_Y, EYE_R, EYE_X, EYE_Y, EYE_Z, MOUTH_Y, MOUTH_Z, BROW_Z, LIP_Z, shade, type RigRefs } from './rigPose'

/** A stylised interviewer, head and shoulders, seated (ADR 0007). Units are metres; the head centre is at y=1.5. */
export function CodeAvatar({ look, refs }: { look: AvatarLook; refs: RigRefs }) {
  const lipColour = useMemo(() => shade(look.skin, -0.25), [look.skin])

  return (
    <group ref={refs.body}>
      {/* Torso and shoulders */}
      <group ref={refs.shoulders}>
        <mesh position={[0, 1.06, -0.02]} scale={[1.45, 0.85, 0.6]}>
          <capsuleGeometry args={[0.19, 0.22, 8, 24]} />
          <meshStandardMaterial color={look.jacket} roughness={0.8} />
        </mesh>
        <mesh position={[0, 1.27, 0.07]} rotation={[0.35, 0, 0]}>
          <coneGeometry args={[0.07, 0.12, 3]} />
          <meshStandardMaterial color={look.shirt} roughness={0.9} />
        </mesh>
      </group>
      <mesh position={[0, 1.33, 0]}>
        <cylinderGeometry args={[0.05, 0.058, 0.12, 20]} />
        <meshStandardMaterial color={look.skin} roughness={0.7} />
      </mesh>

      {/* Head: pivots at the neck */}
      <group position={[0, 1.38, 0]}>
        <group ref={refs.head}>
          <group position={[0, 0.12, 0]}>
            <mesh scale={[0.88, 1.08, 0.95]}>
              <sphereGeometry args={[0.17, 40, 32]} />
              <meshStandardMaterial color={look.skin} roughness={0.65} />
            </mesh>
            {/* Ears */}
            {[-1, 1].map((side) => (
              <mesh key={side} position={[side * 0.148, 0.01, 0]} scale={[0.4, 1, 0.7]}>
                <sphereGeometry args={[0.035, 16, 12]} />
                <meshStandardMaterial color={look.skin} roughness={0.7} />
              </mesh>
            ))}
            {/* Hair */}
            <mesh position={[0, 0.06, -0.012]} scale={[0.93, 0.9, 0.98]}>
              <sphereGeometry args={[0.172, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.45]} />
              <meshStandardMaterial color={look.hair} roughness={0.9} />
            </mesh>
            {look.hairStyle === 'long' && (
              <mesh position={[0, -0.09, -0.07]} scale={[1, 1.5, 0.6]}>
                <sphereGeometry args={[0.15, 32, 24]} />
                <meshStandardMaterial color={look.hair} roughness={0.9} />
              </mesh>
            )}
            {/* Nose */}
            <mesh position={[0, -0.015, 0.172]} scale={[0.7, 1.2, 1]}>
              <sphereGeometry args={[0.022, 16, 12]} />
              <meshStandardMaterial color={shade(look.skin, -0.06)} roughness={0.7} />
            </mesh>
            {/* Eyes */}
            {([-1, 1] as const).map((side) => (
              <group key={side}>
                <mesh position={[side * EYE_X, EYE_Y, EYE_Z]}>
                  <sphereGeometry args={[EYE_R, 20, 16]} />
                  <meshStandardMaterial color="#f8fafc" roughness={0.3} />
                </mesh>
                <mesh ref={side < 0 ? refs.irisL : refs.irisR} position={[side * EYE_X, EYE_Y, EYE_Z + EYE_R * 0.82]}>
                  <sphereGeometry args={[EYE_R * 0.45, 16, 12]} />
                  <meshStandardMaterial color={look.iris} roughness={0.2} />
                </mesh>
                <mesh
                  ref={side < 0 ? refs.lidL : refs.lidR}
                  position={[side * EYE_X, EYE_Y + EYE_R, EYE_Z + EYE_R * 0.95]}
                >
                  <boxGeometry args={[EYE_R * 2.3, EYE_R * 2, 0.006]} />
                  <meshStandardMaterial color={shade(look.skin, -0.04)} roughness={0.7} />
                </mesh>
                <mesh ref={side < 0 ? refs.browL : refs.browR} position={[side * EYE_X, BROW_Y, BROW_Z]}>
                  <boxGeometry args={[0.06, 0.011, 0.012]} />
                  <meshStandardMaterial color={look.hair} roughness={0.9} />
                </mesh>
              </group>
            ))}
            {/* Mouth: a dark opening between two lips */}
            <mesh ref={refs.mouth} position={[0, MOUTH_Y, MOUTH_Z]}>
              <sphereGeometry args={[0.034, 24, 12]} />
              <meshStandardMaterial color="#3a1414" roughness={0.9} />
            </mesh>
            <mesh ref={refs.upperLip} position={[0, MOUTH_Y + 0.008, LIP_Z]} rotation={[0, 0, Math.PI / 2]}>
              <capsuleGeometry args={[0.006, 0.055, 4, 12]} />
              <meshStandardMaterial color={lipColour} roughness={0.6} />
            </mesh>
            <mesh ref={refs.lowerLip} position={[0, MOUTH_Y - 0.008, LIP_Z]} rotation={[0, 0, Math.PI / 2]}>
              <capsuleGeometry args={[0.007, 0.05, 4, 12]} />
              <meshStandardMaterial color={lipColour} roughness={0.6} />
            </mesh>
            {([-1, 1] as const).map((side) => (
              <mesh
                key={side}
                ref={side < 0 ? refs.cornerL : refs.cornerR}
                position={[side * 0.04, MOUTH_Y, LIP_Z - 0.004]}
              >
                <sphereGeometry args={[0.007, 10, 8]} />
                <meshStandardMaterial color={lipColour} roughness={0.6} />
              </mesh>
            ))}
          </group>
        </group>
      </group>
    </group>
  )
}
