import React from 'react';
import { HeroScene, HeroSceneProps } from './HeroScene';

export const LandingHero: React.FC<HeroSceneProps> = (props) => {
  return <HeroScene {...props} />;
};
