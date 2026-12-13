export default interface NowPlayingData {
    id: number,
    station_name: string,
    song_name: string | null,
    artist: string | null,
    updatetAt: string
}