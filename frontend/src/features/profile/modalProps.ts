/** What every dialog of the account tells the page. */
export interface ProfileModalProps {
  onClose: () => void;
  /** Called with the message for the page after the server saved the change. */
  onSaved: (message: string) => void;
}
