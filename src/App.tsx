import { PointMountain } from './components/PointMountain';
import { Waits, Rules, Compare, Limits, Footer } from './components/Sections';
import { Problem } from './components/Why';
import { Teaser } from './components/Teaser';
import { useMotion } from './lib/motion';

export default function App() {
  useMotion();
  return (
    <>
      <a className="skip" href="#demo">Skip to the route planner</a>
      <main>
        <PointMountain />
        <Problem />
        <Waits />
        <Teaser />
        <Rules />
        <Compare />
        <Limits />
      </main>
      <Footer />
    </>
  );
}
