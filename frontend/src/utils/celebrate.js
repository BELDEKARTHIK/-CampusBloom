import toast from 'react-hot-toast';

// Called after any XP-awarding action to celebrate consistently across the app.
export function celebrateReward(reward) {
  if (!reward) return;

  toast.success(`+${reward.xpGained} XP · +${reward.coinsGained} 🪙`, { icon: '✨' });

  if (reward.leveledUp) {
    setTimeout(() => toast.success(`Level up! You're now Level ${reward.level} 🎉`, { icon: '🚀', duration: 4000 }), 400);
  }

  if (reward.newlyEarnedBadges?.length) {
    reward.newlyEarnedBadges.forEach((badge, i) => {
      setTimeout(() => toast.success(`Badge unlocked: ${badge.name} ${badge.icon}`, { duration: 4000 }), 800 + i * 500);
    });
  }
}
