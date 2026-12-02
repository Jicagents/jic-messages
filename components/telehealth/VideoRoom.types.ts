export type VideoRoomProps = {
  url: string;
  token: string;
  /** Captions are on for this practice: show what the patient's and guests' browsers send. */
  captions: boolean;
  /** The provider pressed hang up, or the room closed. */
  onLeft: () => void;
  onError: (message: string) => void;
};
