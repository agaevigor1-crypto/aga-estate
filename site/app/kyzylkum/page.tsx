import LandscapePage, { landscapeMetadata } from "../components/LandscapePage";
import { landscapes } from "../lib/landscapes";

const place = landscapes[1];

export const generateMetadata = () => landscapeMetadata(place);

export default function Page() {
  return <LandscapePage place={place} />;
}
