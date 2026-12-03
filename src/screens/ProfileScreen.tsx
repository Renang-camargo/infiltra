import { ProfileEditor } from '../components/ProfileEditor';
import { ScreenHeader } from '../components/ui';
import { api, toast, useNet } from '../net/client';
import { currentProfile, saveProfile } from '../profile/profile';

export function ProfileScreen({ onClose }: { onClose: () => void }) {
  const { room } = useNet();
  return (
    <div className="screen profile">
      <ScreenHeader title="Seu perfil" onBack={onClose} />
      <ProfileEditor
        initial={currentProfile()}
        confirmLabel="Salvar perfil"
        onConfirm={(p) => {
          saveProfile(p);
          if (room) void api.updateProfile(p);
          toast('Perfil salvo!', 'success');
          onClose();
        }}
      />
    </div>
  );
}
