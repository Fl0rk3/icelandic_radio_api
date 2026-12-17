export default interface StationData {
    id: number,
    name: string,
    category: string
    frequency: number,
    isRealFm: boolean
    tags: string[],
    stream_url: string,
    logo: string
}